// Voice profile per character. One place to tune how each persona sounds.
//
// Browser TTS: most devices have one or two Hebrew voices, so personas of the same gender share a voice
// and differ by rate, pitch and pauses. Natural ("Online"/"Neural") voices ignore pitch, so pitch is only
// applied to classic voices.
// `cloudVoice` is reserved for the cloud TTS phase (Azure he-IL Neural voices, same as Edge's natural voices).

import type { CharacterId } from "./types";

export interface VoiceProfile {
  gender: "female" | "male";
  /** Multiplied by the user's playback speed (0.75 / 1 / 1.25). */
  rate: number;
  /** Pitch when a voice of the right gender is available (classic voices only). */
  pitch: number;
  /** Pitch when only a voice of the other gender exists, to approximate the persona. */
  fallbackPitch: number;
  /** Silence between sentences (ms). */
  sentencePauseMs: number;
  /** Silence between breaths inside a long sentence (ms). */
  breathPauseMs: number;
  /** Cloud TTS voice name for phase 2. */
  cloudVoice: string;
}

export const VOICE_PROFILES: Record<CharacterId, VoiceProfile> = {
  // sharp & relatable: normal pace, slightly bright
  noa: { gender: "female", rate: 1.0, pitch: 1.08, fallbackPitch: 1.25, sentencePauseMs: 380, breathPauseMs: 160, cloudVoice: "he-IL-HilaNeural" },
  // energetic & funny: faster, brighter, short pauses
  maya: { gender: "female", rate: 1.1, pitch: 1.18, fallbackPitch: 1.35, sentencePauseMs: 240, breathPauseMs: 110, cloudVoice: "he-IL-HilaNeural" },
  // analytical & witty: measured, a bit lower
  itay: { gender: "male", rate: 0.96, pitch: 0.92, fallbackPitch: 0.72, sentencePauseMs: 460, breathPauseMs: 180, cloudVoice: "he-IL-AvriNeural" },
  // grounded & practical: slow, low, long pauses
  omer: { gender: "male", rate: 0.92, pitch: 0.85, fallbackPitch: 0.65, sentencePauseMs: 520, breathPauseMs: 220, cloudVoice: "he-IL-AvriNeural" },
};

/** Name patterns used to tell Hebrew voices apart (Windows/Edge, macOS/Safari, Android). */
const FEMALE_NAME = /carmit|hila|female|קרמית|הילה/i;
const MALE_NAME = /asaf|avri|אסף|אברי|(^|[^e])male/i;

export const isFemaleVoice = (name: string) => FEMALE_NAME.test(name);
export const isMaleVoice = (name: string) => MALE_NAME.test(name) && !/female/i.test(name);
export const isNaturalVoice = (name: string) => /natural|online|neural|premium|enhanced/i.test(name);
