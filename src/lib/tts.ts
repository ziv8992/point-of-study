"use client";
// Hebrew TTS (window.speechSynthesis) + karaoke word timing.
// Hybrid sync: real `onboundary` word events when the browser provides them, otherwise a deterministic
// character-length timer — so highlighting stays smooth on every browser (and even with no Hebrew voice).

export interface Token {
  text: string;
  /** Latin text → render inside <bdi dir="ltr"> */
  latin: boolean;
  /** Index into the spoken words, or the index of the word it "belongs" to (for parenthetical English). */
  wordIndex: number;
  spoken: boolean;
}

const LATIN = /[A-Za-z]/;

/** Split a subtitle sentence into tokens. "(Anchoring Bias)" stays one non-spoken token. */
export function tokenize(sentence: string): Token[] {
  const out: Token[] = [];
  const re = /\([^)]*\)|\S+/g;
  let m: RegExpExecArray | null;
  let w = -1;
  while ((m = re.exec(sentence))) {
    const text = m[0];
    const paren = text.startsWith("(") && text.endsWith(")");
    if (paren) {
      out.push({ text, latin: LATIN.test(text), wordIndex: Math.max(0, w), spoken: false });
    } else {
      w++;
      out.push({ text, latin: LATIN.test(text) && !/[א-ת]/.test(text), wordIndex: w, spoken: true });
    }
  }
  return out;
}

/** Text passed to the TTS engine: parenthetical English terms removed so the voice reads smooth Hebrew. */
export function ttsText(sentence: string): string {
  return sentence.replace(/\s*\([^)]*\)/g, "").replace(/\s+/g, " ").trim();
}

/** Group tokens into subtitle chunks of 4–5 spoken words. */
export function chunkTokens(tokens: Token[], size = 5): Token[][] {
  const chunks: Token[][] = [];
  let cur: Token[] = [];
  let words = 0;
  for (const t of tokens) {
    if (t.spoken && words >= size) {
      chunks.push(cur);
      cur = [];
      words = 0;
    }
    cur.push(t);
    if (t.spoken) words++;
  }
  if (cur.length) chunks.push(cur);
  // avoid a lonely 1-word last chunk
  if (chunks.length > 1 && chunks[chunks.length - 1].filter((t) => t.spoken).length === 1) {
    const last = chunks.pop()!;
    chunks[chunks.length - 1].push(...last);
  }
  return chunks;
}

export const ttsSupported = () => typeof window !== "undefined" && "speechSynthesis" in window;

let voicesCache: SpeechSynthesisVoice[] = [];
export async function loadVoices(): Promise<SpeechSynthesisVoice[]> {
  if (!ttsSupported()) return [];
  voicesCache = window.speechSynthesis.getVoices();
  if (voicesCache.length) return voicesCache;
  await new Promise<void>((resolve) => {
    const t = setTimeout(resolve, 1200);
    window.speechSynthesis.addEventListener(
      "voiceschanged",
      () => {
        clearTimeout(t);
        resolve();
      },
      { once: true },
    );
  });
  voicesCache = window.speechSynthesis.getVoices();
  return voicesCache;
}

const FEMALE = /carmit|hila|female|woman|zira|גברת|אישה|noa|tamar|shira/i;
const MALE = /asaf|avri|male|man|david|גבר/i;

export function pickVoice(gender: "female" | "male"): { voice: SpeechSynthesisVoice | null; pitch: number } {
  const he = voicesCache.filter((v) => v.lang?.toLowerCase().startsWith("he") || v.lang?.toLowerCase().startsWith("iw"));
  const want = gender === "female" ? FEMALE : MALE;
  const avoid = gender === "female" ? MALE : FEMALE;
  const exact = he.find((v) => want.test(v.name) && !(gender === "female" && /\bmale\b/i.test(v.name)));
  if (exact) return { voice: exact, pitch: 1 };
  const neutral = he.find((v) => !avoid.test(v.name)) ?? he[0] ?? null;
  // only one Hebrew voice available → shift pitch to approximate the persona's gender
  return { voice: neutral, pitch: gender === "female" ? 1.15 : 0.8 };
}

/** Estimated speaking time in ms for Hebrew text at a given rate. */
export function estimateMs(text: string, rate: number): number {
  return Math.max(900, ((text.length * 72) / rate) + 250);
}

export interface PlayOptions {
  sentences: string[];
  gender: "female" | "male";
  rate: number;
  startAt?: number;
  muted?: boolean;
  onSentence: (i: number) => void;
  onWord: (sentenceIdx: number, wordIdx: number) => void;
  onEnd: () => void;
}

/** Plays a vlog sentence by sentence. Pause = stop + remember sentence; resume restarts that sentence. */
export class VlogSpeaker {
  private gen = 0;
  private timers: number[] = [];
  current = 0;

  stop() {
    this.gen++;
    this.timers.forEach((t) => clearInterval(t));
    this.timers.forEach((t) => clearTimeout(t));
    this.timers = [];
    if (ttsSupported()) window.speechSynthesis.cancel();
  }

  async play(opts: PlayOptions) {
    this.stop();
    const gen = this.gen;
    await loadVoices();
    if (gen !== this.gen) return;
    this.speak(opts, opts.startAt ?? 0, gen);
  }

  private speak(opts: PlayOptions, i: number, gen: number) {
    if (gen !== this.gen) return;
    if (i >= opts.sentences.length) {
      opts.onEnd();
      return;
    }
    this.current = i;
    opts.onSentence(i);
    const text = ttsText(opts.sentences[i]);
    const words = text.split(" ").filter(Boolean);
    // char offset of each spoken word (for boundary mapping) + cumulative timer weights
    const offsets: number[] = [];
    const weights: number[] = [];
    let pos = 0;
    for (const w of words) {
      offsets.push(pos);
      pos += w.length + 1;
      weights.push(w.length + 2 + (/[,.!?…]$/.test(w) ? 4 : 0));
    }
    const totalW = weights.reduce((a, b) => a + b, 0) || 1;
    const est = estimateMs(text, opts.rate);
    const start = performance.now();
    let boundarySeen = false;
    let lastWord = -1;
    const emit = (w: number) => {
      if (w !== lastWord && gen === this.gen) {
        lastWord = w;
        opts.onWord(i, w);
      }
    };
    emit(0);

    let finished = false;
    const next = () => {
      if (finished || gen !== this.gen) return;
      finished = true;
      this.timers.forEach((t) => clearInterval(t));
      this.timers = [];
      const pause = window.setTimeout(() => this.speak(opts, i + 1, gen), 220);
      this.timers.push(pause);
    };

    // deterministic timer (fallback & smoothing)
    const tick = window.setInterval(() => {
      if (boundarySeen) return;
      const elapsed = performance.now() - start;
      const target = (elapsed / est) * totalW;
      let acc = 0;
      let idx = 0;
      for (; idx < weights.length; idx++) {
        acc += weights[idx];
        if (acc > target) break;
      }
      emit(Math.min(idx, words.length - 1));
    }, 60);
    this.timers.push(tick);

    const useVoice = !opts.muted && ttsSupported();
    if (!useVoice) {
      this.timers.push(window.setTimeout(next, est));
      return;
    }
    const u = new SpeechSynthesisUtterance(text);
    const { voice, pitch } = pickVoice(opts.gender);
    if (voice) u.voice = voice;
    u.lang = voice?.lang ?? "he-IL";
    u.rate = opts.rate;
    u.pitch = pitch;
    u.onboundary = (e) => {
      if (e.name && e.name !== "word") return;
      boundarySeen = true;
      let w = 0;
      while (w + 1 < offsets.length && offsets[w + 1] <= e.charIndex) w++;
      emit(w);
    };
    u.onend = next;
    u.onerror = (e) => {
      if (e.error === "interrupted" || e.error === "canceled") return;
      // voice failed → keep the karaoke going on the timer
      this.timers.push(window.setTimeout(next, Math.max(0, est - (performance.now() - start))));
    };
    // safety: some browsers never fire onend
    this.timers.push(window.setTimeout(next, est * 2.2 + 2000));
    window.speechSynthesis.speak(u);
  }
}

/** Short sample for the profile "השמעת דוגמה" button. */
export async function playSample(rate: number, gender: "female" | "male" = "female") {
  if (!ttsSupported()) return false;
  await loadVoices();
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance("היי! ככה אני נשמעת. בואו נבין את המאמר ביחד.");
  const { voice, pitch } = pickVoice(gender);
  if (voice) u.voice = voice;
  u.lang = voice?.lang ?? "he-IL";
  u.rate = rate;
  u.pitch = pitch;
  window.speechSynthesis.speak(u);
  return !!voice;
}
