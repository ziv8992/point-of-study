// Verbatim quote verification.
// Every quote the AI returns is checked against the real PDF text. If it is not an exact
// (normalized) substring of the cited page or an adjacent page, it is REPLACED with the
// most similar verbatim sentence from the chapter's actual pages.
// Dependency-free: shared by the Edge Functions (Deno) and the website (Node / browser).

import type { GeneratedVlog, PageText } from "./types.ts";

/** Normalize text for comparison: unify quotes/dashes, rejoin hyphenated line breaks, collapse whitespace. */
export function normalizeText(input: string): string {
  return (input || "")
    .normalize("NFKC")
    .replace(/[\u00AD\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, "") // soft hyphen, zero-width & bidi marks
    .replace(/[\u2018\u2019\u201A\u201B\u2032\u0060\u00B4]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F\u2033\u00AB\u00BB\u05F4]/g, '"')
    .replace(/[\u2010\u2011\u2012\u2013\u2014\u2015\u2212]/g, "-")
    .replace(/\uFB01/g, "fi")
    .replace(/\uFB02/g, "fl")
    .replace(/([A-Za-z])-\s*\n\s*([a-z])/g, "$1$2") // "heu-\nristics" -> "heuristics"
    .replace(/\s+/g, " ")
    .trim();
}

/** Lower-cased, punctuation-light form used for matching. */
function canon(input: string): string {
  return normalizeText(input)
    .toLowerCase()
    .replace(/["'`]/g, "")
    .replace(/\s*-\s*/g, "-")
    .replace(/\s+([.,;:!?)])/g, "$1")
    .replace(/\(\s+/g, "(")
    .trim();
}

/** Split normalized page text into sentences (keeps the original verbatim wording). */
export function splitSentences(text: string): string[] {
  const norm = normalizeText(text);
  if (!norm) return [];
  const parts = norm
    // split after . ! ? (also Hebrew sof-pasuq) followed by space + capital/quote/digit/Hebrew letter
    .split(/(?<=[.!?\u05C3])\s+(?=["'(\[]?[A-Z0-9\u05D0-\u05EA])/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 25 && s.split(" ").length >= 5);
  return parts;
}

function tokens(s: string): string[] {
  return canon(s)
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((w) => w.length > 1);
}

/** Similarity in [0,1]: blend of token-set Dice coefficient and bigram overlap. */
export function similarity(a: string, b: string): number {
  const ta = tokens(a);
  const tb = tokens(b);
  if (!ta.length || !tb.length) return 0;
  const sa = new Set(ta);
  const sb = new Set(tb);
  let inter = 0;
  sa.forEach((w) => {
    if (sb.has(w)) inter++;
  });
  const dice = (2 * inter) / (sa.size + sb.size);
  const bigrams = (t: string[]) => {
    const out = new Set<string>();
    for (let i = 0; i < t.length - 1; i++) out.add(t[i] + " " + t[i + 1]);
    return out;
  };
  const ba = bigrams(ta);
  const bb = bigrams(tb);
  let binter = 0;
  ba.forEach((g) => {
    if (bb.has(g)) binter++;
  });
  const bdice = ba.size + bb.size ? (2 * binter) / (ba.size + bb.size) : 0;
  return 0.55 * dice + 0.45 * bdice;
}

function pageText(pages: PageText[], page: number): string {
  return pages.find((p) => p.page === page)?.text ?? "";
}

/** Find the verbatim (normalized) slice of the page that matches the quote, preserving original casing. */
function extractVerbatim(page: string, quote: string): string | null {
  const normPage = normalizeText(page);
  const idx = canon(normPage).indexOf(canon(quote));
  if (idx < 0) return null;
  // canon() only lowercases / strips quote marks / tightens spaces, so map back by locating via a regex.
  const words = normalizeText(quote)
    .replace(/["'`]/g, "")
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/-/g, "\\s*-\\s*"));
  if (!words.length) return null;
  const re = new RegExp(words.join(`["'\`]?\\s*["'\`]?`), "i");
  const m = normPage.match(re);
  return m ? m[0] : normalizeText(quote);
}

/** Paragraph-ish context around a sentence on a page (~ 2 sentences before / after). */
export function surroundingParagraph(page: string, sentence: string): string {
  const sentences = splitSentences(page);
  const target = canon(sentence);
  let best = -1;
  let bestScore = 0;
  sentences.forEach((s, i) => {
    const c = canon(s);
    const score = c.includes(target) || target.includes(c) ? 1 : similarity(s, sentence);
    if (score > bestScore) {
      bestScore = score;
      best = i;
    }
  });
  if (best < 0) return normalizeText(page).slice(0, 900);
  return sentences.slice(Math.max(0, best - 2), best + 3).join(" ");
}

export interface QuoteCheck {
  quote_en: string;
  quote_page: number;
  quote_verified: boolean;
  source_paragraph: string;
  replaced: boolean;
}

/**
 * Verify one quote. `candidatePages` = the chapter's pages (used for the similarity fallback search).
 */
export function verifyQuote(
  quote: string,
  quotePage: number,
  pages: PageText[],
  candidatePages?: number[],
): QuoteCheck {
  const q = normalizeText(quote);
  // 1) exact substring on cited page or adjacent pages
  for (const p of [quotePage, quotePage - 1, quotePage + 1]) {
    const txt = pageText(pages, p);
    if (q.length >= 12 && txt && canon(txt).includes(canon(q))) {
      const verbatim = extractVerbatim(txt, q) ?? q;
      return {
        quote_en: verbatim,
        quote_page: p,
        quote_verified: true,
        source_paragraph: surroundingParagraph(txt, verbatim),
        replaced: false,
      };
    }
  }
  // 2) sentence-level similarity search across the chapter's pages (fallback: all pages)
  const searchPages =
    candidatePages && candidatePages.length ? pages.filter((p) => candidatePages.includes(p.page)) : pages;
  const pool = searchPages.length ? searchPages : pages;
  let best: { s: string; page: number; score: number } | null = null;
  for (const p of pool) {
    for (const s of splitSentences(p.text)) {
      const proximityBonus = Math.abs(p.page - quotePage) <= 1 ? 0.04 : 0;
      const score = similarity(q, s) + proximityBonus;
      if (!best || score > best.score) best = { s, page: p.page, score };
    }
  }
  if (best && best.s) {
    const s = best.s.length > 420 ? best.s.slice(0, 417).replace(/\s+\S*$/, "") + "..." : best.s;
    return {
      quote_en: s,
      quote_page: best.page,
      quote_verified: true, // it IS a verbatim sentence from the PDF now
      source_paragraph: surroundingParagraph(pageText(pages, best.page), best.s),
      replaced: true,
    };
  }
  return { quote_en: q, quote_page: quotePage, quote_verified: false, source_paragraph: "", replaced: false };
}

/** Parse a page range string like "3-7", "p. 1124–1126", "12" into page numbers. */
export function parsePageRange(range: string, pages: PageText[]): number[] {
  const nums = (range || "").match(/\d+/g)?.map(Number) ?? [];
  if (!nums.length) return pages.map((p) => p.page);
  const lo = Math.min(...nums);
  const hi = Math.max(...nums);
  const out = pages.map((p) => p.page).filter((n) => n >= lo - 1 && n <= hi + 1);
  return out.length ? out : pages.map((p) => p.page);
}

/** Verify every vlog quote in-place-safe (returns new objects). */
export function verifyVlogQuotes<T extends GeneratedVlog>(vlogs: T[], pages: PageText[], pageRange: string): T[] {
  const candidates = parsePageRange(pageRange, pages);
  return vlogs.map((v) => {
    const r = verifyQuote(v.quote_en, Number(v.quote_page) || candidates[0] || 1, pages, candidates);
    return {
      ...v,
      quote_en: r.quote_en,
      quote_page: r.quote_page,
      quote_verified: r.quote_verified,
      source_paragraph: r.source_paragraph,
    };
  });
}
