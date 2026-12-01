"use client";
// Course data access. Cloud courses live in Supabase (RLS-protected); the demo course and all
// courses in "local mode" live in browser storage so the website works fully offline.

import { buildDemoCourse, DEMO_COURSE_ID } from "@/data/demoCourse";
import { getSupabase, isSupabaseConfigured } from "./supabase";
import { ls, type SessionUser } from "./session";
import type {
  Chapter,
  Course,
  CourseSummary,
  GeneratedCourse,
  GeneratedQuestion,
  GeneratedRemediation,
  GeneratedVlog,
  QuizQuestion,
  RemediationCard,
  Vlog,
} from "./types";

const LS_COURSES = (uid: string) => `pos:courses:${uid}`;
const LS_DEMO = (uid: string) => `pos:demo:${uid}`;
const uid = (u: SessionUser | null) => u?.id ?? "anon";

const isLocal = (id: string) => id === DEMO_COURSE_ID || !isSupabaseConfigured || id.startsWith("local-");

function localAll(u: SessionUser | null): Record<string, Course> {
  return ls.get<Record<string, Course>>(LS_COURSES(uid(u)), {});
}
function localGet(u: SessionUser | null, id: string): Course | null {
  if (id === DEMO_COURSE_ID) return ls.get<Course | null>(LS_DEMO(uid(u)), null) ?? buildDemoCourse();
  return localAll(u)[id] ?? null;
}
function localPut(u: SessionUser | null, c: Course) {
  if (c.id === DEMO_COURSE_ID) return ls.set(LS_DEMO(uid(u)), c);
  const all = localAll(u);
  all[c.id] = c;
  ls.set(LS_COURSES(uid(u)), all);
}

export function resetDemo(u: SessionUser | null) {
  ls.del(LS_DEMO(uid(u)));
}

export function sortCourse(c: Course): Course {
  c.chapters.sort((a, b) => a.chapter_index - b.chapter_index);
  for (const ch of c.chapters) {
    ch.vlogs = (ch.vlogs ?? []).sort((a, b) => a.order_index - b.order_index);
    ch.quiz_questions = ch.quiz_questions ?? [];
    ch.remediation_cards = (ch.remediation_cards ?? []).sort((a, b) => a.created_at.localeCompare(b.created_at));
    ch.cheat_sheet = ch.cheat_sheet ?? [];
  }
  c.glossary_terms = (c.glossary_terms ?? []).sort((a, b) => a.chapter_index - b.chapter_index);
  return c;
}

const summarize = (c: Course): CourseSummary => ({
  id: c.id,
  title: c.title,
  original_filename: c.original_filename,
  created_at: c.created_at,
  is_demo: c.is_demo,
  is_public: c.is_public,
  completed: c.chapters.filter((ch) => ch.status === "completed").length,
  total: c.chapters.length || 5,
});

export async function listCourses(u: SessionUser): Promise<CourseSummary[]> {
  const demo = summarize(localGet(u, DEMO_COURSE_ID)!);
  if (!isSupabaseConfigured) {
    const local = Object.values(localAll(u))
      .map(summarize)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
    return [...local, demo];
  }
  const { data, error } = await getSupabase()
    .from("courses")
    .select("id,title,original_filename,created_at,is_demo,is_public,chapters(status)")
    .eq("user_id", u.id)
    .order("created_at", { ascending: false });
  if (error) throw error;
  const cloud = (data ?? []).map((c) => ({
    id: c.id as string,
    title: c.title as string,
    original_filename: c.original_filename as string,
    created_at: c.created_at as string,
    is_demo: c.is_demo as boolean,
    is_public: c.is_public as boolean,
    completed: ((c.chapters as { status: string }[]) ?? []).filter((x) => x.status === "completed").length,
    total: ((c.chapters as unknown[]) ?? []).length || 5,
  }));
  return [...cloud, demo];
}

const COURSE_SELECT = "*, chapters(*, vlogs(*), quiz_questions(*), remediation_cards(*)), glossary_terms(*)";

export async function getCourse(u: SessionUser | null, id: string): Promise<Course | null> {
  if (isLocal(id)) {
    const c = localGet(u, id);
    return c ? sortCourse(structuredClone(c)) : null;
  }
  const { data, error } = await getSupabase().from("courses").select(COURSE_SELECT).eq("id", id).maybeSingle();
  if (error) throw error;
  return data ? sortCourse(data as Course) : null;
}

/** Public share view (anyone, no login): demo or a cloud course with is_public = true. */
export async function getPublicCourse(id: string): Promise<Course | null> {
  if (id === DEMO_COURSE_ID) return sortCourse(buildDemoCourse());
  if (!isSupabaseConfigured) return null;
  const { data } = await getSupabase().from("courses").select(COURSE_SELECT).eq("id", id).eq("is_public", true).maybeSingle();
  return data ? sortCourse(data as Course) : null;
}

const vlogRow = (v: GeneratedVlog, chapter_id: string, order_index: number, is_remedial = false) => ({
  chapter_id,
  order_index,
  character_id: v.character_id,
  pov_title: v.pov_title,
  script_he: v.script_he,
  key_term_he: v.key_term_he,
  key_term_en: v.key_term_en,
  quote_en: v.quote_en,
  quote_page: v.quote_page,
  quote_verified: v.quote_verified ?? false,
  source_paragraph: v.source_paragraph ?? "",
  scenes: v.scenes,
  hashtags: v.hashtags,
  is_remedial,
  is_liked: false,
  is_saved: false,
});

const questionRow = (q: GeneratedQuestion, chapter_id: string, is_remedial = false) => ({
  chapter_id,
  question_he: q.question_he,
  options_he: q.options_he,
  correct_index: q.correct_index,
  explanation_he: q.explanation_he,
  concept_tag: q.concept_tag,
  is_remedial,
});

/** Persist a freshly generated course. Returns the new course id. */
export async function createCourse(
  u: SessionUser,
  gen: GeneratedCourse,
  meta: { original_filename: string; pdf_url: string | null },
): Promise<string> {
  if (!isSupabaseConfigured) {
    const id = "local-" + crypto.randomUUID();
    const course: Course = {
      id,
      user_id: u.id,
      title: gen.title,
      original_filename: meta.original_filename,
      pdf_url: null,
      source_language: gen.source_language,
      pages_text: gen.pages_text,
      is_demo: false,
      is_public: false,
      created_at: new Date().toISOString(),
      glossary_terms: gen.glossary.map((g) => ({ ...g, id: crypto.randomUUID(), course_id: id })),
      chapters: gen.chapters.map((ch, i) => {
        const chId = crypto.randomUUID();
        return {
          id: chId,
          course_id: id,
          chapter_index: ch.chapter_index,
          chapter_type: ch.chapter_type,
          title_he: ch.title_he,
          summary_he: ch.summary_he,
          page_range: ch.page_range,
          status: i === 0 ? "unlocked" : "locked",
          cheat_sheet: ch.cheat_sheet,
          vlogs: ch.vlogs.map((v, j) => ({ ...vlogRow(v, chId, j), id: crypto.randomUUID() }) as Vlog),
          quiz_questions: ch.quiz.map((q) => ({ ...questionRow(q, chId), id: crypto.randomUUID() })),
          remediation_cards: [],
        } satisfies Chapter;
      }),
    };
    localPut(u, course);
    return id;
  }

  const sb = getSupabase();
  const { data: course, error } = await sb
    .from("courses")
    .insert({
      user_id: u.id,
      title: gen.title,
      original_filename: meta.original_filename,
      pdf_url: meta.pdf_url,
      source_language: gen.source_language,
      pages_text: gen.pages_text,
    })
    .select("id")
    .single();
  if (error || !course) throw error ?? new Error("insert course failed");
  try {
    const { data: chapters, error: chErr } = await sb
      .from("chapters")
      .insert(
        gen.chapters.map((ch, i) => ({
          course_id: course.id,
          chapter_index: ch.chapter_index,
          chapter_type: ch.chapter_type,
          title_he: ch.title_he,
          summary_he: ch.summary_he,
          page_range: ch.page_range,
          status: i === 0 ? "unlocked" : "locked",
          cheat_sheet: ch.cheat_sheet,
        })),
      )
      .select("id, chapter_index");
    if (chErr || !chapters) throw chErr;
    const idOf = (idx: number) => chapters.find((c) => c.chapter_index === idx)!.id as string;
    const vlogs = gen.chapters.flatMap((ch) => ch.vlogs.map((v, j) => vlogRow(v, idOf(ch.chapter_index), j)));
    const quiz = gen.chapters.flatMap((ch) => ch.quiz.map((q) => questionRow(q, idOf(ch.chapter_index))));
    const results = await Promise.all([
      sb.from("vlogs").insert(vlogs),
      sb.from("quiz_questions").insert(quiz),
      gen.glossary.length ? sb.from("glossary_terms").insert(gen.glossary.map((g) => ({ ...g, course_id: course.id }))) : null,
    ]);
    const failed = results.find((r) => r && r.error);
    if (failed?.error) throw failed.error;
  } catch (e) {
    await sb.from("courses").delete().eq("id", course.id);
    throw e;
  }
  return course.id as string;
}

export async function deleteCourse(u: SessionUser, id: string) {
  if (id === DEMO_COURSE_ID) return resetDemo(u);
  if (isLocal(id)) {
    const all = localAll(u);
    delete all[id];
    return ls.set(LS_COURSES(uid(u)), all);
  }
  const sb = getSupabase();
  const { data } = await sb.from("courses").select("pdf_url").eq("id", id).maybeSingle();
  if (data?.pdf_url) await sb.storage.from("articles").remove([data.pdf_url]);
  const { error } = await sb.from("courses").delete().eq("id", id);
  if (error) throw error;
}

/** Make a course shareable. Returns the public URL. */
export async function shareCourse(u: SessionUser, id: string): Promise<{ url: string; ok: boolean }> {
  const url = `${window.location.origin}/share/${id}`;
  if (id === DEMO_COURSE_ID) return { url, ok: true };
  if (isLocal(id)) return { url, ok: false };
  const { error } = await getSupabase().from("courses").update({ is_public: true }).eq("id", id);
  if (error) throw error;
  return { url, ok: true };
}

export async function completeChapter(u: SessionUser | null, course: Course, chapterId: string): Promise<Course> {
  const c = structuredClone(course);
  const idx = c.chapters.findIndex((ch) => ch.id === chapterId);
  if (idx < 0) return c;
  c.chapters[idx].status = "completed";
  const next = c.chapters[idx + 1];
  if (next && next.status === "locked") next.status = "unlocked";
  if (isLocal(c.id)) {
    localPut(u, c);
  } else {
    const sb = getSupabase();
    await sb.from("chapters").update({ status: "completed" }).eq("id", chapterId);
    if (next) await sb.from("chapters").update({ status: next.status }).eq("id", next.id);
  }
  return c;
}

export async function setVlogFlag(
  u: SessionUser | null,
  course: Course,
  vlogId: string,
  flag: "is_liked" | "is_saved",
  value: boolean,
): Promise<Course> {
  const c = structuredClone(course);
  for (const ch of c.chapters) for (const v of ch.vlogs) if (v.id === vlogId) v[flag] = value;
  if (isLocal(c.id)) localPut(u, c);
  else await getSupabase().from("vlogs").update({ [flag]: value }).eq("id", vlogId);
  return c;
}

/** Append remediation items (card + remedial vlog + optional verification question) to a chapter's feed. */
export async function addRemediation(
  u: SessionUser | null,
  course: Course,
  chapterId: string,
  rem: { card?: GeneratedRemediation["card"]; vlog?: GeneratedVlog; question?: GeneratedQuestion; afterVlogId?: string },
): Promise<{ course: Course; vlogId?: string; questionId?: string; cardId?: string }> {
  const c = structuredClone(course);
  const ch = c.chapters.find((x) => x.id === chapterId);
  if (!ch) return { course: c };
  const order = ch.vlogs.reduce((m, v) => Math.max(m, v.order_index), 0) + 1;
  let card: RemediationCard | undefined;
  let vlog: Vlog | undefined;
  let question: QuizQuestion | undefined;

  if (isLocal(c.id)) {
    if (rem.card) card = { id: crypto.randomUUID(), chapter_id: chapterId, ...rem.card, created_at: new Date().toISOString() };
    if (rem.vlog) vlog = { ...vlogRow(rem.vlog, chapterId, order, true), id: crypto.randomUUID() } as Vlog;
    if (rem.question) question = { ...questionRow(rem.question, chapterId, true), id: crypto.randomUUID() };
  } else {
    const sb = getSupabase();
    if (rem.card) {
      const r = await sb.from("remediation_cards").insert({ chapter_id: chapterId, ...rem.card }).select().single();
      if (r.error) throw r.error;
      card = r.data as RemediationCard;
    }
    if (rem.vlog) {
      const r = await sb.from("vlogs").insert(vlogRow(rem.vlog, chapterId, order, true)).select().single();
      if (r.error) throw r.error;
      vlog = r.data as Vlog;
    }
    if (rem.question) {
      const r = await sb.from("quiz_questions").insert(questionRow(rem.question, chapterId, true)).select().single();
      if (r.error) throw r.error;
      question = r.data as QuizQuestion;
    }
  }
  if (card) ch.remediation_cards.push(card);
  if (vlog) ch.vlogs.push(vlog);
  if (question) ch.quiz_questions.push(question);
  if (isLocal(c.id)) localPut(u, c);
  return { course: c, vlogId: vlog?.id, questionId: question?.id, cardId: card?.id };
}

/** Upload the PDF to Supabase Storage (bucket "articles"). Returns the storage path or null. */
export async function uploadPdf(u: SessionUser, file: File): Promise<string | null> {
  if (!isSupabaseConfigured) return null;
  const safe = file.name.replace(/[^\w.\-]+/g, "_").slice(-80);
  const path = `${u.id}/${Date.now()}-${safe}`;
  const { error } = await getSupabase().storage.from("articles").upload(path, file, {
    contentType: "application/pdf",
    upsert: false,
  });
  if (error) throw error;
  return path;
}
