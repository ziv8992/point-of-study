// Pre-TTS text preparation for Hebrew narration. Dependency-free, shared by the website and (later)
// a server-side cloud TTS function.
//
// The subtitle shows the original sentence; the voice receives a cleaned, speakable version:
//   - numbers, percentages, shekels, ranges and "8×7×6" become Hebrew words with the right gender
//   - page references "(p. 1128)" become "עמוד ..."; English terms in parentheses are subtitle-only
//   - emoji and hashtags are removed; abbreviations and a few hard words get a pronunciation respelling
//   - long sentences are split into "breaths" at natural clause boundaries
// Every display token keeps the text it is spoken as, so karaoke highlighting stays aligned even when
// one displayed word is spoken as several ("25%" -> "עשרים וחמישה אחוז").

import { decimal, num, two, type Gender } from "./hebrewNumbers.ts";

export interface Token {
  /** Text exactly as shown in the subtitle. */
  text: string;
  /** Latin text → render inside <bdi dir="ltr">. */
  latin: boolean;
  /** Karaoke index: shared by a spoken token and the silent tokens that follow it. */
  wordIndex: number;
  /** Whether this token produces speech. */
  spoken: boolean;
  /** What the voice says for this token ("" when silent). */
  say: string;
}

export interface Breath {
  /** Text passed to the TTS engine for this breath. */
  text: string;
  /** For each spoken token in the breath: its karaoke wordIndex and char offset inside `text`. */
  words: { wordIndex: number; offset: number; length: number }[];
}

export interface PreparedSentence {
  tokens: Token[];
  breaths: Breath[];
}

/** Breaths longer than this many spoken words are split at a clause boundary when possible. */
export const MAX_BREATH_WORDS = 14;
const MIN_BREATH_WORDS = 4;

// ---------------------------------------------------------------- lexicon

/** Whole-token replacements (abbreviations, English names, acronyms). Keys are matched without punctuation. */
export const LEXICON: Record<string, string> = {
  'או"ם': "אוּ״ם",
  "או״ם": "אוּ״ם",
  'האו"ם': "הָאוּ״ם",
  "האו״ם": "הָאוּ״ם",
  'באו"ם': "בָּאוּ״ם",
  "באו״ם": "בָּאוּ״ם",
  'ש"ח': "שקלים",
  "ש״ח": "שקלים",
  "וכו׳": "וכולי",
  "וכו'": "וכולי",
  'ד"ר': "דוקטור",
  "ד״ר": "דוקטור",
  "פרופ׳": "פרופסור",
  "פרופ'": "פרופסור",
  "עמ׳": "עמוד",
  "עמ'": "עמוד",
  'ארה"ב': "ארצות הברית",
  "ארה״ב": "ארצות הברית",
  POV: "פִּי אוֹ וִי",
  AI: "אֵיי אַיי",
  PDF: "פִּי דִי אֶף",
  vs: "לעומת",
  Tversky: "טְבֶרְסְקִי",
  Kahneman: "כָּהֲנֶמָן",
};

/** Substring respellings for Hebrew stems that voices tend to mispronounce (prefixes keep working). */
export const STEM_LEXICON: [RegExp, string][] = [
  [/היוריסטיק/g, "הֶיוּרִיסְטִיק"],
  [/סטטיסטיק/g, "סְטָטִיסְטִיק"],
  [/קוגניטיבי/g, "קוֹגְנִיטִיבִי"],
  [/רגרסיה/g, "רֶגְרֶסְיָה"],
];

/** Nouns counted with masculine numbers (default is feminine, which is also the abstract counting form). */
const MASC_NOUN =
  /^(אחוז|אחוזים|שקל|שקלים|ש״ח|ש"ח|דולר|דולרים|יורו|ילדים|תינוקות|אנשים|משתתפים|נבדקים|מהנדסים|עורכי|סטודנטים|ימים|חודשים|שבועות|פרקים|מאמרים|ניסויים|עמודים|מטר|מטרים|קילו|קילומטר|גרם|בתי|מקרים|צעדים|שלבים|פריטים|מספרים|חברים|מבחנים|קורסים|שיעורים|ציונים|בתים|רגעים|שקלים)$/;
const FEM_NOUN = /^(פעמים|שנים|שעות|דקות|שניות|מדינות|שאלות|תשובות|נקודות|מילים|אפשרויות|קבוצות|בנות|נשים|משמרות|הרצאות|עגבניות)$/;

const HEB = /[א-ת]/;
const LATIN = /[A-Za-z]/;
const EMOJI = /\p{Extended_Pictographic}️?|‍/gu;

function clean(word: string): string {
  return word.replace(/^["'״׳“”«(]+|[.,!?:;…"'״”»)]+$/g, "");
}

function nounGender(next: string | undefined): Gender | null {
  if (!next) return null;
  const w = clean(next);
  if (MASC_NOUN.test(w)) return "m";
  if (FEM_NOUN.test(w)) return "f";
  return null;
}

/** Speakable form of one display word. `next` is the following display word (for number gender). */
export function sayWord(word: string, next?: string): string {
  let w = word.replace(EMOJI, "").replace(/…/g, ".");
  if (!w.trim()) return "";
  const lead = (w.match(/^["'“”«(]+/) ?? [""])[0];
  const trail = (w.match(/[.,!?:;"'”»)]+$/) ?? [""])[0];
  let core = w.slice(lead.length, w.length - trail.length);
  const punct = trail.replace(/["'”»)]/g, "");

  // 8×7×6
  if (/^\d+(?:\s*[×x*]\s*\d+)+$/.test(core)) {
    return core.split(/[×x*]/).map((n) => num(Number(n), "f")).join(" כפול ") + punct;
  }
  // ranges: 1124-1128, ב-1124–1128
  let m = core.match(/^([בהולמשכ]{0,3})-?(\d+)[-–](\d+)$/);
  if (m) return `${m[1]}${num(Number(m[2]), "f")} עד ${num(Number(m[3]), "f")}${punct}`;
  // numbers: 25, 2,250, 3.5, 25%, 30₪, ב-1974, מ-10
  m = core.match(/^([בהולמשכ]{0,3})-?(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)(%|₪)?$/);
  if (m) {
    const [, prefix, digits, unit] = m;
    const value = digits.replace(/,/g, "");
    const g: Gender = unit ? "m" : nounGender(next) ?? "f";
    let words: string;
    if (value.includes(".")) words = decimal(value, g);
    else if (value === "2" && !unit && nounGender(next)) words = two(g);
    else words = num(Number(value), g);
    const unitWord = unit === "%" ? " אחוז" : unit === "₪" ? " שקלים" : "";
    return `${prefix}${words}${unitWord}${punct}`;
  }
  // Hebrew prefix glued to an English word with a hyphen: ו-Kahneman -> וKahneman
  core = core.replace(/^([בהולמשכ]{1,2})-(?=[A-Za-z])/, "$1");
  const prefixed = core.match(/^([בהולמשכ]{0,2})(.*)$/)!;
  const lex = LEXICON[core] ?? (LEXICON[prefixed[2]] ? prefixed[1] + LEXICON[prefixed[2]] : undefined);
  if (lex) core = lex;
  else if (HEB.test(core)) for (const [re, to] of STEM_LEXICON) core = core.replace(re, to);
  core = core.replace(/["“”«»]/g, "");
  return core ? core + punct : punct.replace(/^[,]/, "");
}

/** Split a subtitle sentence into tokens, each with what it is spoken as. */
export function tokenize(sentence: string): Token[] {
  const raw = sentence.match(/\([^)]*\)[.,!?:;…]*|\S+/g) ?? [];
  const out: Token[] = [];
  let w = -1;
  raw.forEach((text, i) => {
    let say = "";
    const parenMatch = text.match(/^\(([^)]*)\)([.,!?:;…]*)$/);
    if (parenMatch) {
      const inner = parenMatch[1].trim();
      const after = parenMatch[2].replace(/…/g, ".");
      const page = inner.match(/^pp?\.\s*(\d+)(?:\s*[-–]\s*(\d+))?$/i);
      if (page) say = page[2] ? `עמודים ${num(+page[1], "f")} עד ${num(+page[2], "f")}` : `עמוד ${num(+page[1], "f")}`;
      else if (!LATIN.test(inner)) say = inner.split(/\s+/).map((x, j, arr) => sayWord(x, arr[j + 1])).join(" ");
      // English terms in parentheses stay subtitle-only; their trailing punctuation moves to the previous word
      if (after) {
        if (say) say += after;
        else {
          const prev = [...out].reverse().find((t) => t.spoken);
          if (prev && !/[.,!?]$/.test(prev.say)) prev.say += after;
        }
      }
    } else if (/^[—–-]+$/.test(text)) {
      // a dash is a short pause: add a comma to the previous spoken token
      const prev = [...out].reverse().find((t) => t.spoken);
      if (prev && !/[.,!?]$/.test(prev.say)) prev.say += ",";
    } else if (!text.startsWith("#")) {
      const next = raw[i + 1];
      say = sayWord(text, next && !next.startsWith("(") ? next : undefined);
    }
    say = say.trim();
    const spoken = /[\p{L}\p{N}]/u.test(say);
    if (spoken) w++;
    out.push({
      text,
      latin: LATIN.test(text) && !HEB.test(text),
      wordIndex: Math.max(0, w),
      spoken,
      say: spoken ? say : "",
    });
  });
  return out;
}

const CLAUSE_START = /^(ו|אבל|כש|כי|אז|רק|אחרי|לפני|למרות|בגלל|שזה|שאם)/;

function buildBreath(tokens: Token[]): Breath {
  let text = "";
  const words: Breath["words"] = [];
  for (const t of tokens) {
    if (!t.spoken) continue;
    if (text) text += " ";
    words.push({ wordIndex: t.wordIndex, offset: text.length, length: t.say.length });
    text += t.say;
  }
  return { text, words };
}

/** Tokenize + split into breaths (separate TTS utterances with a short pause between them). */
export function prepareSentence(sentence: string, maxWords = MAX_BREATH_WORDS): PreparedSentence {
  const tokens = tokenize(sentence);
  const spokenCount = (ts: Token[]) => ts.reduce((n, t) => n + (t.spoken ? t.say.split(/\s+/).length : 0), 0);
  const groups: Token[][] = [];
  let cur: Token[] = [];
  for (let i = 0; i < tokens.length; i++) {
    cur.push(tokens[i]);
    const t = tokens[i];
    const nextSpoken = tokens.slice(i + 1).find((x) => x.spoken);
    const restWords = spokenCount(tokens.slice(i + 1));
    const canSplit =
      t.spoken &&
      /,$/.test(t.say) &&
      nextSpoken &&
      CLAUSE_START.test(nextSpoken.say) &&
      spokenCount(cur) >= MIN_BREATH_WORDS &&
      restWords >= MIN_BREATH_WORDS;
    if (canSplit && spokenCount(cur) + restWords > maxWords) {
      t.say = t.say.replace(/,$/, ".");
      groups.push(cur);
      cur = [];
    }
  }
  if (cur.length) groups.push(cur);
  const breaths = groups.map(buildBreath).filter((b) => b.text);
  return { tokens, breaths };
}

/** Plain speakable text for a whole script (e.g. for a cloud TTS request or a voice sample). */
export function prepareForSpeech(text: string): string {
  return text
    .split(/(?<=[.!?…])\s+/)
    .map((s) => prepareSentence(s).breaths.map((b) => b.text).join(" "))
    .filter(Boolean)
    .join(" ");
}
