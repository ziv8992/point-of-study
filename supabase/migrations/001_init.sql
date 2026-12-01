-- =====================================================================
-- Point of Study — initial schema
-- Tables, indexes, profile trigger, Row Level Security and Storage.
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id               uuid primary key references auth.users (id) on delete cascade,
  email            text,
  playback_speed   numeric not null default 1.0 check (playback_speed in (0.75, 1.0, 1.25)),
  onboarding_seen  boolean not null default false,
  created_at       timestamptz not null default now()
);

-- auto-create a profile for every new auth user (incl. anonymous guests)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- courses
-- ---------------------------------------------------------------------
create table if not exists public.courses (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title              text not null,
  original_filename  text,
  pdf_url            text,
  source_language    text not null default 'en' check (source_language in ('en', 'he')),
  pages_text         jsonb not null default '[]'::jsonb,
  is_demo            boolean not null default false,
  is_public          boolean not null default false,
  created_at         timestamptz not null default now()
);
create index if not exists courses_user_id_idx on public.courses (user_id, created_at desc);
create index if not exists courses_public_idx on public.courses (id) where is_public;

-- ---------------------------------------------------------------------
-- chapters
-- ---------------------------------------------------------------------
create table if not exists public.chapters (
  id             uuid primary key default gen_random_uuid(),
  course_id      uuid not null references public.courses (id) on delete cascade,
  chapter_index  int not null check (chapter_index between 1 and 5),
  chapter_type   text not null check (chapter_type in ('phenomenon', 'theory', 'method', 'findings', 'implications')),
  title_he       text not null,
  summary_he     text not null default '',
  page_range     text not null default '',
  status         text not null default 'locked' check (status in ('unlocked', 'locked', 'completed')),
  cheat_sheet    jsonb not null default '[]'::jsonb,
  unique (course_id, chapter_index)
);
create index if not exists chapters_course_idx on public.chapters (course_id, chapter_index);

-- ---------------------------------------------------------------------
-- vlogs
-- ---------------------------------------------------------------------
create table if not exists public.vlogs (
  id                uuid primary key default gen_random_uuid(),
  chapter_id        uuid not null references public.chapters (id) on delete cascade,
  order_index       int not null default 0,
  character_id      text not null check (character_id in ('noa', 'maya', 'itay', 'omer')),
  pov_title         text not null,
  script_he         text not null,
  key_term_he       text not null default '',
  key_term_en       text not null default '',
  quote_en          text not null default '',
  quote_page        int,
  quote_verified    boolean not null default true,
  source_paragraph  text not null default '',
  scenes            jsonb not null default '[]'::jsonb,
  hashtags          text[] not null default '{}',
  is_remedial       boolean not null default false,
  is_liked          boolean not null default false,
  is_saved          boolean not null default false
);
create index if not exists vlogs_chapter_idx on public.vlogs (chapter_id, order_index);

-- ---------------------------------------------------------------------
-- quiz_questions
-- ---------------------------------------------------------------------
create table if not exists public.quiz_questions (
  id              uuid primary key default gen_random_uuid(),
  chapter_id      uuid not null references public.chapters (id) on delete cascade,
  question_he     text not null,
  options_he      jsonb not null default '[]'::jsonb,
  correct_index   int not null check (correct_index between 0 and 3),
  explanation_he  text not null default '',
  concept_tag     text not null default '',
  is_remedial     boolean not null default false
);
create index if not exists quiz_chapter_idx on public.quiz_questions (chapter_id);

-- ---------------------------------------------------------------------
-- glossary_terms
-- ---------------------------------------------------------------------
create table if not exists public.glossary_terms (
  id             uuid primary key default gen_random_uuid(),
  course_id      uuid not null references public.courses (id) on delete cascade,
  term_he        text not null,
  term_en        text not null default '',
  definition_he  text not null,
  chapter_index  int not null default 1
);
create index if not exists glossary_course_idx on public.glossary_terms (course_id, chapter_index);

-- ---------------------------------------------------------------------
-- remediation_cards
-- ---------------------------------------------------------------------
create table if not exists public.remediation_cards (
  id                     uuid primary key default gen_random_uuid(),
  chapter_id             uuid not null references public.chapters (id) on delete cascade,
  diagnosis_he           text not null,
  simple_explanation_he  text not null,
  created_at             timestamptz not null default now()
);
create index if not exists remediation_chapter_idx on public.remediation_cards (chapter_id, created_at);

-- =====================================================================
-- Row Level Security
-- =====================================================================
alter table public.profiles          enable row level security;
alter table public.courses           enable row level security;
alter table public.chapters          enable row level security;
alter table public.vlogs             enable row level security;
alter table public.quiz_questions    enable row level security;
alter table public.glossary_terms    enable row level security;
alter table public.remediation_cards enable row level security;

-- helper: does the current user own this course?  (security definer avoids recursive RLS cost)
create or replace function public.owns_course(cid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.courses c where c.id = cid and c.user_id = auth.uid());
$$;

create or replace function public.course_is_public(cid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.courses c where c.id = cid and c.is_public);
$$;

create or replace function public.chapter_course(chid uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select course_id from public.chapters where id = chid;
$$;

-- profiles: only yourself
drop policy if exists "profiles self select" on public.profiles;
drop policy if exists "profiles self update" on public.profiles;
drop policy if exists "profiles self insert" on public.profiles;
create policy "profiles self select" on public.profiles for select using (auth.uid() = id);
create policy "profiles self update" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);
create policy "profiles self insert" on public.profiles for insert with check (auth.uid() = id);

-- courses: owner CRUD, public read when is_public
drop policy if exists "courses owner all" on public.courses;
drop policy if exists "courses public read" on public.courses;
create policy "courses owner all" on public.courses for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "courses public read" on public.courses for select
  using (is_public = true);

-- chapters
drop policy if exists "chapters owner all" on public.chapters;
drop policy if exists "chapters public read" on public.chapters;
create policy "chapters owner all" on public.chapters for all
  using (public.owns_course(course_id)) with check (public.owns_course(course_id));
create policy "chapters public read" on public.chapters for select
  using (public.course_is_public(course_id));

-- glossary
drop policy if exists "glossary owner all" on public.glossary_terms;
drop policy if exists "glossary public read" on public.glossary_terms;
create policy "glossary owner all" on public.glossary_terms for all
  using (public.owns_course(course_id)) with check (public.owns_course(course_id));
create policy "glossary public read" on public.glossary_terms for select
  using (public.course_is_public(course_id));

-- vlogs
drop policy if exists "vlogs owner all" on public.vlogs;
drop policy if exists "vlogs public read" on public.vlogs;
create policy "vlogs owner all" on public.vlogs for all
  using (public.owns_course(public.chapter_course(chapter_id)))
  with check (public.owns_course(public.chapter_course(chapter_id)));
create policy "vlogs public read" on public.vlogs for select
  using (public.course_is_public(public.chapter_course(chapter_id)));

-- quiz_questions
drop policy if exists "quiz owner all" on public.quiz_questions;
drop policy if exists "quiz public read" on public.quiz_questions;
create policy "quiz owner all" on public.quiz_questions for all
  using (public.owns_course(public.chapter_course(chapter_id)))
  with check (public.owns_course(public.chapter_course(chapter_id)));
create policy "quiz public read" on public.quiz_questions for select
  using (public.course_is_public(public.chapter_course(chapter_id)));

-- remediation_cards
drop policy if exists "remediation owner all" on public.remediation_cards;
drop policy if exists "remediation public read" on public.remediation_cards;
create policy "remediation owner all" on public.remediation_cards for all
  using (public.owns_course(public.chapter_course(chapter_id)))
  with check (public.owns_course(public.chapter_course(chapter_id)));
create policy "remediation public read" on public.remediation_cards for select
  using (public.course_is_public(public.chapter_course(chapter_id)));

-- =====================================================================
-- Storage: private bucket "articles"; files live under <user_id>/<file>
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('articles', 'articles', false, 26214400, array['application/pdf'])
on conflict (id) do nothing;

drop policy if exists "articles owner read" on storage.objects;
drop policy if exists "articles owner insert" on storage.objects;
drop policy if exists "articles owner delete" on storage.objects;
create policy "articles owner read" on storage.objects for select
  using (bucket_id = 'articles' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "articles owner insert" on storage.objects for insert
  with check (bucket_id = 'articles' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "articles owner delete" on storage.objects for delete
  using (bucket_id = 'articles' and (storage.foldername(name))[1] = auth.uid()::text);
