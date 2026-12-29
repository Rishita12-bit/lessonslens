# LessonLens — Your Personal AI Language Teacher

LessonLens is a mobile-first AI language teacher for CBSE Class 6–8 students learning **French** and **German**.

> **Scan your textbook. Understand your lesson. Learn smarter.**

## What Students Get

### 1. Homepage & scanning
- Clean indigo and soft violet homepage with French/German, class (6–8) and explanation language (English/Hinglish) choices.
- Continue Learning, recent lessons, real learning progress and a simple How It Works section.
- Camera capture where the browser supports it, multi-page image upload (1–5 pages), drag and drop, page previews, replace and remove actions.
- Client-side image compression before upload and clear loading/error states.
- Real Gemini analysis of the uploaded textbook pages (OCR extraction + lesson generation). No sample data is used when `GEMINI_API_KEY` is set.

### 2. Guided AI teacher
After scanning, the lesson opens as six guided steps with Previous/Next navigation and a progress indicator:
1. **Understand** the concept
2. **Vocabulary** cards with word meanings and audio
3. **Grammar** cards with rules, exam tricks, tables and examples
4. **Listen** to the chapter lines at normal and slow speed
5. **Practise** with quick chapter-based checks
6. **Check understanding** and mark the lesson complete

### 3. Interactive practice
- Multiple-choice, fill-in-the-blank, vocabulary and short-answer questions generated from the scanned chapter.
- Immediate feedback, correct answer and explanation for every question.
- Real score calculation, answer review, retry and saved practice history.
- The existing **Exam Checker & Notebook** tab is preserved: Section A–D exam practice, hints, model answers, French/German special character bar, typed AI grading and notebook photo grading.

### 4. Learning dashboard (`/progress`)
- Recent lessons and open saved chapters.
- Completed chapters (only when marked complete in the guided lesson).
- Practice history with real scores and modes.
- Topics to revise based on recorded mistakes.
- Copy progress summary for parents; local history can be cleared.

## Preserved Features
- Gemini API integration (`GEMINI_API_KEY`, `GEMINI_MODEL`) and the two-step textbook analysis pipeline.
- French and German support.
- English and Hinglish explanation options.
- Web Speech API audio for French/German (normal and slow).
- Supabase authentication, cloud chapters and usage limits when env vars are configured.
- Saved lessons (local browser + cloud sync when signed in).
- Exam preparation Sections A–D and strict notebook photo grading.
- Razorpay payment routes and pricing page (disabled through `APP_CONFIG.paymentsEnabled` by default).
- Legacy saved lessons remain compatible because new practice fields are optional.

## Getting Started

```bash
# 1. Install dependencies
npm ci

# 2. Copy env file and add your keys (never commit .env.local)
cp .env.example .env.local

# 3. Run the app
npm run dev
```

Open `http://localhost:3000`.

Without `GEMINI_API_KEY`, the app runs in Demo Mode with built-in sample chapters. To analyze real textbook pages, set `GEMINI_API_KEY` in `.env.local` (and in Vercel for production).

## Environment Variables

Names are unchanged:

| Variable | Purpose |
| --- | --- |
| `GEMINI_API_KEY` | Live textbook scanning and AI grading (server only) |
| `GEMINI_MODEL` | Gemini model name (default: `gemini-3.5-flash-lite`) |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only key for payment upgrades |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | Optional Razorpay payments |

## Commands

```bash
npm run dev      # local development server
npm run build    # production build
npm run start    # serve the production build
npm run lint     # ESLint (flat config)
npx tsc --noEmit # TypeScript check
```

## Deploying to Vercel
1. Push the branch/repository to GitHub.
2. Import the repository in Vercel.
3. Add the environment variables above in **Project Settings → Environment Variables**.
4. Deploy. For Supabase sign-in, set the production URL and `/auth/callback` redirect URL in Supabase Authentication settings.

## Project Structure
- `app/` — Next.js App Router pages and API routes (`/`, `/progress`, `/pricing`, `/legal`, `/api/*`).
- `components/` — reusable UI and learning components (`LandingHome`, `ScanPanel`, `LessonReader`, `PracticeMode`, `QuickPractice`, `ExamPracticePanel`, `AuthBar`, icons).
- `lib/` — Gemini client, prompts and schemas, practice helpers, progress and learning stats, Supabase clients, language config, speech, usage limits and payments.
- `tests/` — existing project tests (if present in your checkout).
