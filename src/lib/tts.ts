"use client";
// Hebrew TTS (window.speechSynthesis) + karaoke word timing.
//
// Pipeline per sentence: prepareSentence() turns the subtitle into speakable "breaths" (numbers in words,
// pronunciation respellings, English terms subtitle-only, long sentences split). Each breath is one
// utterance, spoken with the character's voice profile (rate, pitch, pauses).
// Karaoke sync is hybrid: real `onboundary` word events when the browser sends them, otherwise a
// deterministic timer weighted by spoken length — so highlighting works on every browser, even silent.

import { prepareForSpeech, prepareSentence, type Breath, type Token } from "@shared/speechPrep";
import { VOICE_PROFILES, isFemaleVoice, isMaleVoice, isNaturalVoice } from "./voices";
import type { CharacterId } from "./types";

export type { Token } from "@shared/speechPrep";
export { tokenize } from "@shared/speechPrep";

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
    const t = setTimeout(resolve, 1500);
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

export const hebrewVoices = () =>
  voicesCache.filter((v) => /^(he|iw)/i.test(v.lang ?? ""));

export interface VoiceChoice {
  voice: SpeechSynthesisVoice | null;
  /** The voice matches the persona's gender. */
  matched: boolean;
  natural: boolean;
}

/** Best Hebrew voice for a gender: right gender first, natural voices first, then any Hebrew voice. */
export function pickVoice(gender: "female" | "male"): VoiceChoice {
  const he = hebrewVoices();
  const rank = (v: SpeechSynthesisVoice) => (isNaturalVoice(v.name) ? 0 : 1);
  const same = he.filter((v) => (gender === "female" ? isFemaleVoice(v.name) : isMaleVoice(v.name))).sort((a, b) => rank(a) - rank(b));
  if (same[0]) return { voice: same[0], matched: true, natural: isNaturalVoice(same[0].name) };
  // a voice whose gender we can't tell is better than one that is clearly the other gender
  const unknown = he.filter((v) => !isFemaleVoice(v.name) && !isMaleVoice(v.name)).sort((a, b) => rank(a) - rank(b));
  const v = unknown[0] ?? he.sort((a, b) => rank(a) - rank(b))[0] ?? null;
  return { voice: v, matched: !!unknown[0] && gender === "female", natural: v ? isNaturalVoice(v.name) : false };
}

/** Estimated speaking time in ms for Hebrew text at a given rate. */
export function estimateMs(text: string, rate: number): number {
  return Math.max(700, (text.length * 72) / rate + 200);
}

export interface PlayOptions {
  sentences: string[];
  characterId: CharacterId;
  /** User playback speed (0.75 / 1 / 1.25). */
  rate: number;
  startAt?: number;
  muted?: boolean;
  onSentence: (i: number) => void;
  /** wordIndex refers to Token.wordIndex of the displayed sentence. */
  onWord: (sentenceIdx: number, wordIndex: number) => void;
  onEnd: () => void;
}

function configure(u: SpeechSynthesisUtterance, characterId: CharacterId, userRate: number) {
  const p = VOICE_PROFILES[characterId];
  const choice = pickVoice(p.gender);
  if (choice.voice) {
    u.voice = choice.voice;
    u.lang = choice.voice.lang;
  } else u.lang = "he-IL";
  u.rate = Math.min(2, Math.max(0.5, userRate * p.rate));
  u.pitch = choice.natural ? 1 : choice.matched ? p.pitch : p.fallbackPitch;
  u.volume = 1;
}

/** Plays a vlog sentence by sentence, breath by breath. Pause = stop + remember sentence. */
export class VlogSpeaker {
  private gen = 0;
  private timers: number[] = [];
  current = 0;

  private clearTimers() {
    this.timers.forEach((t) => {
      clearInterval(t);
      clearTimeout(t);
    });
    this.timers = [];
  }

  stop() {
    this.gen++;
    this.clearTimers();
    if (ttsSupported()) window.speechSynthesis.cancel();
  }

  async play(opts: PlayOptions) {
    this.stop();
    const gen = this.gen;
    await loadVoices();
    if (gen !== this.gen) return;
    this.speakSentence(opts, opts.startAt ?? 0, gen);
  }

  private speakSentence(opts: PlayOptions, i: number, gen: number) {
    if (gen !== this.gen) return;
    if (i >= opts.sentences.length) {
      opts.onEnd();
      return;
    }
    this.current = i;
    opts.onSentence(i);
    const { breaths } = prepareSentence(opts.sentences[i]);
    const profile = VOICE_PROFILES[opts.characterId];
    const speakBreath = (b: number) => {
      if (gen !== this.gen) return;
      if (b >= breaths.length) {
        this.timers.push(window.setTimeout(() => this.speakSentence(opts, i + 1, gen), profile.sentencePauseMs));
        return;
      }
      this.speakBreath(opts, i, breaths[b], gen, () => {
        this.timers.push(window.setTimeout(() => speakBreath(b + 1), profile.breathPauseMs));
      });
    };
    if (!breaths.length) {
      opts.onWord(i, 0);
      this.timers.push(window.setTimeout(() => this.speakSentence(opts, i + 1, gen), 600));
      return;
    }
    speakBreath(0);
  }

  private speakBreath(opts: PlayOptions, i: number, breath: Breath, gen: number, next: () => void) {
    const profile = VOICE_PROFILES[opts.characterId];
    const rate = opts.rate * profile.rate;
    const est = estimateMs(breath.text, rate);
    const weights = breath.words.map((w) => w.length + 2 + (/[,.!?]$/.test(breath.text.slice(w.offset, w.offset + w.length)) ? 4 : 0));
    const totalW = weights.reduce((a, b) => a + b, 0) || 1;
    const start = performance.now();
    let boundarySeen = false;
    let last = -1;
    const emit = (k: number) => {
      const wi = breath.words[Math.max(0, Math.min(k, breath.words.length - 1))]?.wordIndex ?? 0;
      if (wi !== last && gen === this.gen) {
        last = wi;
        opts.onWord(i, wi);
      }
    };
    emit(0);

    let finished = false;
    const timers: number[] = [];
    const finish = () => {
      if (finished || gen !== this.gen) return;
      finished = true;
      timers.forEach((t) => {
        clearInterval(t);
        clearTimeout(t);
      });
      emit(breath.words.length - 1);
      next();
    };

    // deterministic timer (fallback when no boundary events)
    const tick = window.setInterval(() => {
      if (boundarySeen) return;
      const target = ((performance.now() - start) / est) * totalW;
      let acc = 0;
      let k = 0;
      for (; k < weights.length; k++) {
        acc += weights[k];
        if (acc > target) break;
      }
      emit(k);
    }, 60);
    timers.push(tick);
    this.timers.push(tick);

    const track = (t: number) => {
      timers.push(t);
      this.timers.push(t);
    };

    if (opts.muted || !ttsSupported()) {
      track(window.setTimeout(finish, est));
      return;
    }
    const u = new SpeechSynthesisUtterance(breath.text);
    configure(u, opts.characterId, opts.rate);
    u.onboundary = (e) => {
      if (e.name && e.name !== "word") return;
      boundarySeen = true;
      let k = 0;
      while (k + 1 < breath.words.length && breath.words[k + 1].offset <= e.charIndex) k++;
      emit(k);
    };
    u.onend = finish;
    u.onerror = (e) => {
      if (e.error === "interrupted" || e.error === "canceled") return;
      // voice failed → keep the karaoke going on the timer
      track(window.setTimeout(finish, Math.max(0, est - (performance.now() - start))));
    };
    // safety: some browsers never fire onend (natural voices can start late, so allow extra time)
    track(window.setTimeout(finish, est * 2.5 + 4000));
    const synth = window.speechSynthesis;
    try {
      synth.resume(); // un-stick a paused engine (Chrome/Edge)
    } catch {
      /* ignore */
    }
    // Edge can drop an utterance spoken in the same tick as cancel(); a short delay avoids it.
    track(window.setTimeout(() => gen === this.gen && synth.speak(u), 60));
  }
}

/** Short sample for the profile "השמעת דוגמה" button. Returns false when no Hebrew voice exists. */
export async function playSample(rate: number, characterId: CharacterId = "noa") {
  if (!ttsSupported()) return false;
  await loadVoices();
  window.speechSynthesis.cancel();
  const female = VOICE_PROFILES[characterId].gender === "female";
  const line = female ? "היי! ככה אני נשמעת. בואו נבין את המאמר ביחד, ב-5 דקות." : "היי! ככה אני נשמע. בואו נבין את המאמר ביחד, ב-5 דקות.";
  const u = new SpeechSynthesisUtterance(prepareForSpeech(line));
  configure(u, characterId, rate);
  setTimeout(() => window.speechSynthesis.speak(u), 60);
  return hebrewVoices().length > 0;
}
