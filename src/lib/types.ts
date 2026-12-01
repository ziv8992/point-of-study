export * from "@shared/types";
import type { ChapterStatus, ChapterType, CharacterId, PageText, Scene } from "@shared/types";

export interface Profile {
  id: string;
  email: string | null;
  playback_speed: number;
  onboarding_seen: boolean;
  created_at?: string;
}

export interface Vlog {
  id: string;
  chapter_id: string;
  order_index: number;
  character_id: CharacterId;
  pov_title: string;
  script_he: string;
  key_term_he: string;
  key_term_en: string;
  quote_en: string;
  quote_page: number | null;
  quote_verified: boolean;
  source_paragraph: string;
  scenes: Scene[];
  hashtags: string[];
  is_remedial: boolean;
  is_liked: boolean;
  is_saved: boolean;
}

export interface QuizQuestion {
  id: string;
  chapter_id: string;
  question_he: string;
  options_he: string[];
  correct_index: number;
  explanation_he: string;
  concept_tag: string;
  is_remedial: boolean;
}

export interface RemediationCard {
  id: string;
  chapter_id: string;
  diagnosis_he: string;
  simple_explanation_he: string;
  created_at: string;
}

export interface Chapter {
  id: string;
  course_id: string;
  chapter_index: number;
  chapter_type: ChapterType;
  title_he: string;
  summary_he: string;
  page_range: string;
  status: ChapterStatus;
  cheat_sheet: string[];
  vlogs: Vlog[];
  quiz_questions: QuizQuestion[];
  remediation_cards: RemediationCard[];
}

export interface GlossaryTerm {
  id: string;
  course_id: string;
  term_he: string;
  term_en: string;
  definition_he: string;
  chapter_index: number;
}

export interface Course {
  id: string;
  user_id: string;
  title: string;
  original_filename: string;
  pdf_url: string | null;
  source_language: "en" | "he";
  pages_text: PageText[];
  is_demo: boolean;
  is_public: boolean;
  created_at: string;
  chapters: Chapter[];
  glossary_terms: GlossaryTerm[];
}

export interface CourseSummary {
  id: string;
  title: string;
  original_filename: string;
  created_at: string;
  is_demo: boolean;
  is_public: boolean;
  completed: number;
  total: number;
}
