# Point of Study 🎬 — `POV: הבנת את המאמר`

A responsive **website** for Israeli university students. You upload an academic article (an English or Hebrew PDF), and it becomes a TikTok/Reels-style **Hebrew vlog feed**:

- 4 fixed student personas (נועה, מאיה, איתי, עומר)
- Karaoke subtitles synced to Hebrew TTS
- Verbatim source quotes, verified against the PDF
- A 5-chapter structure with a cheat sheet (שליף) and glossary (מילון מושגים)
- End-of-chapter quizzes with adaptive remediation (חיזוק)

**Stack:** Next.js 15 (App Router) · TypeScript · Tailwind · Framer Motion · Lucide · canvas-confetti · pdfjs-dist · Supabase (Auth, Postgres + RLS, Storage, Edge Functions) · Google Gemini (`gemini-flash-latest` → `gemini-flash-lite-latest`, then automatic discovery of an active Flash model).

---

## 1. Run locally (works right away)

```bash
npm install
npm run dev
```

Open http://localhost:3000, click **"כניסה מהירה כאורח"** and open **"מאמר לדוגמה"**.

- With **no** env vars, the site runs in **local mode**. Accounts, progress and courses are kept in the browser's storage.
- The **demo course** (Tversky & Kahneman, 1974) is bundled in `src/data/demoCourse.ts`. It works **100% offline, with no AI calls**, so you can use it as a classroom backup.
- To process real PDFs in local mode, create `.env.local` with `GEMINI_API_KEY=...`. The Next.js API routes `/api/process-article` and `/api/remediate-chapter` are then used as a fallback.

## 2. Connect Supabase

```bash
npm i -g supabase            # or: brew install supabase/tap/supabase
supabase login
supabase link --project-ref YOUR-PROJECT-REF
```

Run the migration (creates the tables, the profile trigger, RLS and the `articles` storage bucket):

```bash
supabase db push
```

Or paste `supabase/migrations/001_init.sql` into **Dashboard → SQL Editor → Run**.

In the Supabase dashboard:
- **Authentication → Sign In / Providers → Email:** enable it and turn **off** "Confirm email".
- **Authentication → Sign In / Providers → Anonymous sign-ins:** turn **on** (needed for the guest button).

Set the Gemini key as a secret (get a free key at https://aistudio.google.com/apikey):

```bash
supabase secrets set GEMINI_API_KEY=your-gemini-key
```

Deploy the Edge Functions:

```bash
supabase functions deploy process-article
supabase functions deploy remediate-chapter
```

Create `.env.local` (from **Project Settings → API**):

```bash
cp .env.example .env.local
```

```
NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT-REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR-ANON-KEY
```

## 3. Deploy to Vercel

```bash
npm i -g vercel
vercel
```

Add the two env vars, then deploy to production:

```bash
vercel env add NEXT_PUBLIC_SUPABASE_URL
```

```bash
vercel env add NEXT_PUBLIC_SUPABASE_ANON_KEY
```

```bash
vercel --prod
```

You can also import the GitHub repo at https://vercel.com/new and add the same two env vars. The Gemini key stays in Supabase Secrets; it never goes to the browser.

---

## How it works

| Step | Where |
|---|---|
| Upload a PDF to Storage (`articles/<user_id>/…`) | `src/lib/repo.ts → uploadPdf` |
| Extract text page by page (whitespace and hyphen normalization). Scanned or garbled Hebrew PDFs are sent as base64 for multimodal extraction | `src/lib/pdf.ts` |
| Gemini JSON generation (v1beta) with 3 retries (exponential backoff) and model fallback. On HTTP 404 the server calls `GET /v1beta/models`, picks the best active Flash model that supports `generateContent`, and retries with it. Set `GEMINI_MODEL` to force a model | `supabase/functions/_shared/gemini.ts` |
| Prompt + output sanitizing (5 chapters, personas, gender, scenes) | `supabase/functions/_shared/pipeline.ts` |
| **Verbatim quote verification.** Each quote must be an exact normalized substring of its page or an adjacent page. Otherwise it is replaced by the most similar real sentence from the chapter's pages | `supabase/functions/_shared/quoteVerify.ts` |
| Save course, chapters, vlogs, quizzes and glossary (RLS) | `src/lib/repo.ts → createCourse` |
| Player: snap-scroll feed, Ken Burns scenes, karaoke | `src/components/CoursePlayer.tsx`, `VlogCard.tsx`, `Karaoke.tsx` |
| TTS. Parenthetical English is stripped from what the voice reads. Word highlighting uses `onboundary` events, with a character-length timer as fallback | `src/lib/tts.ts` |
| Quiz → "צריך חיזוק" → remediation card + remedial vlog + verification question | `QuizCard.tsx`, `RemedyCards.tsx`, `remediate-chapter` |
| Printable study guide export (HTML → print/PDF) | `src/lib/exportGuide.ts` |

**Routes:**

| Route | Page |
|---|---|
| `/` | Landing + sign-up/login + guest |
| `/dashboard` | Upload, demo, history, profile |
| `/course/[id]` | Player |
| `/course/[id]/summary` | Course summary |
| `/share/[id]` | Public read-only view; `/share/demo` always works |

**Persona photos:** see `public/characters/README.md`. Until you add photos, the player shows remote stock portraits. If those can't load either, it shows a gradient with the persona's initial.

**Notes:**
- Hebrew voice quality depends on the browser. Chrome and Edge on Windows/macOS have `he-IL` voices. If no Hebrew voice is available, subtitles still run on the timer.
- The demo's `pages_text` contains **excerpts** of the 1974 article, used for quote verification and the source modal. Check page numbers against your own copy of the PDF before using it in teaching.
