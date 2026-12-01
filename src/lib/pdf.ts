"use client";
// Client-side PDF text extraction with pdfjs-dist (page by page, whitespace/hyphen normalized).

import { normalizeText } from "@shared/quoteVerify";
import type { PageText } from "./types";

export interface ExtractResult {
  pages: PageText[];
  totalChars: number;
  language: "en" | "he";
  /** true when the text layer is empty/garbled → send the PDF to the AI for multimodal reading */
  needsMultimodal: boolean;
}

export async function extractPdf(file: File, onProgress?: (p: number) => void): Promise<ExtractResult> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const pages: PageText[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    let text = "";
    let lastY: number | null = null;
    for (const item of content.items) {
      if (!("str" in item)) continue;
      const y = item.transform?.[5] ?? null;
      if (lastY !== null && y !== null && Math.abs(y - lastY) > 2) text += "\n";
      else if (text && !text.endsWith(" ") && !item.str.startsWith(" ")) text += " ";
      text += item.str;
      if (item.hasEOL) text += "\n";
      lastY = y;
    }
    pages.push({ page: i, text: normalizeText(text) });
    onProgress?.(i / doc.numPages);
  }
  const all = pages.map((p) => p.text).join(" ");
  const totalChars = all.replace(/\s/g, "").length;
  const he = (all.match(/[א-ת]/g) || []).length;
  const en = (all.match(/[A-Za-z]/g) || []).length;
  const language = he > en ? "he" : "en";
  // Hebrew PDFs often come out reversed or as presentation forms; treat very short / garbled text as unusable.
  const garbled = (all.match(/[יִ-ﭏ�]/g) || []).length > totalChars * 0.05;
  const needsMultimodal = totalChars < 200 || garbled;
  return { pages, totalChars, language, needsMultimodal };
}

export async function fileToBase64(file: File): Promise<string> {
  const buf = new Uint8Array(await file.arrayBuffer());
  let bin = "";
  const CHUNK = 0x8000;
  for (let i = 0; i < buf.length; i += CHUNK) bin += String.fromCharCode(...buf.subarray(i, i + CHUNK));
  return btoa(bin);
}
