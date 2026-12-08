// Shared domain types — used by the Next.js website AND the Supabase Edge Functions (Deno).
// Keep this file dependency-free.

export type CharacterId = "noa" | "maya" | "itay" | "omer";
export type SceneType = "face" | "cafe" | "street" | "kitchen" | "campus" | "bus";
export type ChapterType = "phenomenon" | "theory" | "method" | "findings" | "implications";
export type ChapterStatus = "unlocked" | "locked" | "completed";

export const CHARACTER_IDS: CharacterId[] = ["noa", "maya", "itay", "omer"];
export const SCENE_TYPES: SceneType[] = ["face", "cafe", "street", "kitchen", "campus", "bus"];
export const CHAPTER_TYPES: ChapterType[] = ["phenomenon", "theory", "method", "findings", "implications"];

export interface PageText {
  page: number;
  text: string;
}

export interface Scene {
  sentence_he: string;
  scene_type: SceneType;
}

/** A vlog as produced by the AI (before DB ids are assigned). */
export interface GeneratedVlog {
  character_id: CharacterId;
  pov_title: string;
  script_he: string;
  key_term_he: string;
  key_term_en: string;
  quote_en: string;
  quote_page: number;
  quote_verified?: boolean;
  source_paragraph?: string;
  scenes: Scene[];
  hashtags: string[];
}

export interface GeneratedQuestion {
  question_he: string;
  options_he: string[];
  correct_index: number;
  explanation_he: string;
  concept_tag: string;
}

export interface GeneratedChapter {
  chapter_index: number;
  chapter_type: ChapterType;
  title_he: string;
  summary_he: string;
  page_range: string;
  cheat_sheet: string[];
  vlogs: GeneratedVlog[];
  quiz: GeneratedQuestion[];
}

export interface GeneratedGlossaryTerm {
  term_he: string;
  term_en: string;
  definition_he: string;
  chapter_index: number;
}

export interface GeneratedCourse {
  title: string;
  source_language: "en" | "he";
  pages_text: PageText[];
  chapters: GeneratedChapter[];
  glossary: GeneratedGlossaryTerm[];
}

export interface GeneratedRemediation {
  card: { diagnosis_he: string; simple_explanation_he: string };
  vlog: GeneratedVlog;
  question: GeneratedQuestion;
}

export interface ProcessArticleRequest {
  title: string;
  original_filename: string;
  source_language?: "en" | "he";
  pages_text: PageText[];
  /** Base64 PDF — only sent when the text layer is empty (scanned / complex RTL PDFs). */
  pdf_base64?: string;
  /**
   * "outline": the course skeleton only (chapters without vlogs/quiz, glossary, persona plan).
   * "chapter": vlogs + quiz for one chapter of a given outline (needs `outline` and `chapter_index`).
   * Omitted: the whole course in one call (older clients).
   */
  mode?: "outline" | "chapter";
  outline?: CourseOutline;
  chapter_index?: number;
}

/** A chapter of the outline: everything except its vlogs and quiz, plus the personas that will present it. */
export interface OutlineChapter extends Omit<GeneratedChapter, "vlogs" | "quiz"> {
  personas: CharacterId[];
}

export interface CourseOutline {
  title: string;
  source_language: "en" | "he";
  pages_text: PageText[];
  chapters: OutlineChapter[];
  glossary: GeneratedGlossaryTerm[];
  model?: string;
}

/** Vlogs + quiz for one chapter (mode "chapter"). */
export interface ChapterContent {
  chapter_index: number;
  vlogs: GeneratedVlog[];
  quiz: GeneratedQuestion[];
  model?: string;
}

export interface RemediateRequest {
  mode: "chapter" | "concept";
  chapter: {
    chapter_index: number;
    chapter_type: ChapterType;
    title_he: string;
    summary_he: string;
    cheat_sheet: string[];
    page_range: string;
  };
  concept_chips: string[];
  free_text?: string;
  wrong_answers: { question_he: string; chosen_he: string; correct_he: string; concept_tag: string }[];
  /** Characters already used in this chapter, so the remedial vlog can use a different one. */
  used_characters: CharacterId[];
  /** Text of the chapter's source pages (for quote grounding + verification). */
  pages_text: PageText[];
}
