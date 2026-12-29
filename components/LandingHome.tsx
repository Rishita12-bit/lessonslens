"use client";

import React, { useMemo } from "react";
import {
  IconArrowRight,
  IconBookOpen,
  IconCamera,
  IconChart,
  IconCheckCircle,
  IconGraduation,
  IconHeadphones,
  IconPen,
  IconSparkles,
  IconTarget,
  IconVolume,
  IconX,
} from "@/components/AppIcons";
import { LANGUAGE_CONFIG } from "@/lib/languages";
import {
  computeLearningStats,
  getContinueChapter,
  sortChaptersByNewest,
} from "@/lib/learningStats";
import type { LessonProgressMap } from "@/lib/lessonProgress";
import { PRACTICE_MODE_LABELS } from "@/lib/practice";
import type { PracticeAttemptRecord } from "@/lib/progressUtils";
import type {
  ChapterLesson,
  ExplanationLanguage,
  GradeLevel,
  SubjectLanguage,
} from "@/lib/schemas";

export interface LearningPrefs {
  subjectLanguage: SubjectLanguage;
  gradeLevel: GradeLevel;
  explanationLanguage: ExplanationLanguage;
}

interface LandingHomeProps {
  prefs: LearningPrefs;
  onPrefsChange: (patch: Partial<LearningPrefs>) => void;
  chapters: ChapterLesson[];
  attempts: PracticeAttemptRecord[];
  progressMap: LessonProgressMap;
  onStartLearning: () => void;
  onOpenChapter: (chapterId: string) => void;
  onOpenProgress: () => void;
  onDeleteChapter?: (chapter: ChapterLesson) => void;
}

const STEP_LABELS = [
  "Understand",
  "Vocabulary",
  "Grammar",
  "Listen",
  "Practise",
  "Check",
];

function ChapterMeta({ chapter }: { chapter: ChapterLesson }) {
  const lang = LANGUAGE_CONFIG[chapter.subjectLanguage || "french"];
  return (
    <span className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-slate-500">
      <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-indigo-700">
        {lang.label}
      </span>
      <span>Class {chapter.gradeLevel}</span>
      <span aria-hidden="true">•</span>
      <span>
        {chapter.explanationLanguage === "hinglish" ? "Hinglish" : "English"}
      </span>
    </span>
  );
}

function SelectorPill({
  active,
  onClick,
  children,
  ariaLabel,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  ariaLabel?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label={ariaLabel}
      className={`rounded-xl border px-3.5 py-2.5 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 ${
        active
          ? "border-indigo-600 bg-indigo-600 text-white shadow-sm shadow-indigo-200"
          : "border-slate-200 bg-white text-slate-700 hover:border-indigo-200 hover:bg-indigo-50/60"
      }`}
    >
      {children}
    </button>
  );
}

export function LandingHome({
  prefs,
  onPrefsChange,
  chapters,
  attempts,
  progressMap,
  onStartLearning,
  onOpenChapter,
  onOpenProgress,
  onDeleteChapter,
}: LandingHomeProps) {
  const stats = useMemo(
    () => computeLearningStats(chapters, attempts, progressMap),
    [chapters, attempts, progressMap]
  );
  const continueChapter = useMemo(
    () => getContinueChapter(chapters, progressMap),
    [chapters, progressMap]
  );
  const recentChapters = useMemo(
    () => sortChaptersByNewest(chapters).slice(0, 4),
    [chapters]
  );
  const langConfig = LANGUAGE_CONFIG[prefs.subjectLanguage];
  const hasAttempts = stats.summary.totalAttempts > 0;

  const continueProgress = continueChapter
    ? progressMap[continueChapter.id]
    : undefined;

  return (
    <div className="pb-16">
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-violet-200/50 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-40 -left-24 h-72 w-72 rounded-full bg-indigo-200/60 blur-3xl"
        />
        <div className="relative mx-auto max-w-6xl px-4 pt-10 pb-6 sm:px-6 lg:pt-16">
          <div className="grid items-center gap-10 lg:grid-cols-[1.05fr_0.95fr]">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-indigo-100 bg-white/80 px-3 py-1.5 text-xs font-bold tracking-wide text-indigo-700 shadow-sm backdrop-blur">
                <IconSparkles className="h-4 w-4" />
                AI language teacher for Classes 6–8
              </span>
              <h1 className="mt-5 text-4xl leading-[1.08] font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">
                Your Personal{" "}
                <span className="bg-gradient-to-r from-indigo-600 to-violet-500 bg-clip-text text-transparent">
                  AI Language Teacher.
                </span>
              </h1>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
                Scan your French or German textbook. Get a simple lesson in
                English or Hinglish, hear the pronunciation, and practise with
                instant feedback — one clear step at a time.
              </p>
              <p className="mt-3 text-sm font-semibold text-indigo-700">
                Scan your textbook. Understand your lesson. Learn smarter.
              </p>

              <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
                <button
                  type="button"
                  onClick={onStartLearning}
                  className="group inline-flex items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-6 py-4 text-base font-bold text-white shadow-lg shadow-indigo-200 transition hover:bg-indigo-700 hover:shadow-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 active:scale-[0.99]"
                >
                  Start Learning
                  <IconArrowRight className="h-5 w-5 transition group-hover:translate-x-0.5" />
                </button>
                <a
                  href="#how-it-works"
                  className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-5 py-4 text-sm font-bold text-slate-700 shadow-sm transition hover:border-indigo-200 hover:bg-indigo-50/50"
                >
                  See how it works
                </a>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-slate-500">
                <span className="flex items-center gap-1.5">
                  <IconGraduation className="h-4 w-4 text-indigo-500" />
                  CBSE French &amp; German
                </span>
                <span className="flex items-center gap-1.5">
                  <IconHeadphones className="h-4 w-4 text-violet-500" />
                  Pronunciation audio
                </span>
                <span className="flex items-center gap-1.5">
                  <IconTarget className="h-4 w-4 text-indigo-500" />
                  Practice with feedback
                </span>
              </div>
            </div>

            {/* Product preview card */}
            <div className="relative mx-auto w-full max-w-md">
              <div
                aria-hidden="true"
                className="absolute -inset-4 -rotate-2 rounded-[2rem] bg-gradient-to-br from-indigo-100 via-violet-100 to-white"
              />
              <div className="relative rounded-[1.75rem] border border-slate-100 bg-white p-5 shadow-2xl shadow-indigo-100/80">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-rose-300" />
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-300" />
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-300" />
                  </div>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700">
                    Step 2 of 6 · Vocabulary
                  </span>
                </div>

                <div className="mt-4">
                  <p className="text-xs font-bold tracking-wide text-indigo-600 uppercase">
                    Leçon 3 · À la cantine
                  </p>
                  <h2 className="mt-1 text-xl font-extrabold text-slate-900">
                    Bonjour, Riya! 👋
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Learn 12 words from your scanned chapter.
                  </p>
                </div>

                <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full w-[34%] rounded-full bg-gradient-to-r from-indigo-500 to-violet-500" />
                </div>

                <div className="mt-4 rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-base font-extrabold text-slate-900">
                        le pain
                      </p>
                      <p className="text-sm text-slate-600">bread</p>
                    </div>
                    <button
                      type="button"
                      aria-label="Example audio control"
                      className="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-600 text-white shadow-md shadow-indigo-200"
                    >
                      <IconVolume className="h-5 w-5" />
                    </button>
                  </div>
                  <p className="mt-2 text-xs text-slate-500">
                    Tip: “pain” sounds like “pan”.
                  </p>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2">
                  {["du riz", "la glace", "le fromage"].map((word) => (
                    <div
                      key={word}
                      className="rounded-xl border border-slate-100 bg-slate-50 px-2 py-2 text-center text-xs font-semibold text-slate-700"
                    >
                      {word}
                    </div>
                  ))}
                </div>

                <div className="mt-4 flex items-center justify-between rounded-2xl bg-slate-900 px-4 py-3 text-white">
                  <div>
                    <p className="text-[10px] font-bold tracking-wide text-indigo-300 uppercase">
                      Quick check
                    </p>
                    <p className="text-xs font-semibold">
                      What does “le pain” mean?
                    </p>
                  </div>
                  <span className="rounded-lg bg-white/10 px-2 py-1 text-[10px] font-bold">
                    bread ✓
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Setup / personalisation */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xl shadow-indigo-100/50 sm:p-7">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold tracking-wide text-violet-600 uppercase">
                Set up your lesson
              </p>
              <h2 className="mt-1 text-xl font-extrabold text-slate-900 sm:text-2xl">
                Make it your lesson
              </h2>
            </div>
            <p className="text-xs text-slate-500">
              Your choices are saved for your next scan.
            </p>
          </div>

          <div className="mt-5 grid gap-5 md:grid-cols-3">
            <div>
              <p className="text-sm font-bold text-slate-800">
                1. Choose your language
              </p>
              <div className="mt-2.5 grid grid-cols-2 gap-2">
                {(["french", "german"] as SubjectLanguage[]).map((lang) => (
                  <SelectorPill
                    key={lang}
                    active={prefs.subjectLanguage === lang}
                    onClick={() => onPrefsChange({ subjectLanguage: lang })}
                  >
                    <span className="block">
                      {LANGUAGE_CONFIG[lang].label}
                    </span>
                    <span className="block text-[11px] font-medium opacity-80">
                      {LANGUAGE_CONFIG[lang].nativeName}
                    </span>
                  </SelectorPill>
                ))}
              </div>
            </div>

            <div>
              <p className="text-sm font-bold text-slate-800">2. Pick your class</p>
              <div className="mt-2.5 grid grid-cols-3 gap-2">
                {([6, 7, 8] as GradeLevel[]).map((grade) => (
                  <SelectorPill
                    key={grade}
                    active={prefs.gradeLevel === grade}
                    onClick={() => onPrefsChange({ gradeLevel: grade })}
                  >
                    Class {grade}
                  </SelectorPill>
                ))}
              </div>
            </div>

            <div>
              <p className="text-sm font-bold text-slate-800">
                3. Explanation language
              </p>
              <div className="mt-2.5 grid grid-cols-2 gap-2">
                <SelectorPill
                  active={prefs.explanationLanguage === "english"}
                  onClick={() => onPrefsChange({ explanationLanguage: "english" })}
                >
                  English
                </SelectorPill>
                <SelectorPill
                  active={prefs.explanationLanguage === "hinglish"}
                  onClick={() => onPrefsChange({ explanationLanguage: "hinglish" })}
                >
                  Hinglish
                </SelectorPill>
              </div>
              <p className="mt-2 text-[11px] text-slate-500">
                Hinglish explains ideas in Hindi + English (Roman script).
              </p>
            </div>
          </div>

          <div className="mt-5 flex flex-col gap-2 rounded-2xl border border-indigo-100 bg-indigo-50/60 px-4 py-3 text-sm text-indigo-900 sm:flex-row sm:items-center sm:justify-between">
            <span>
              Ready for <strong>{langConfig.label}</strong> · Class{" "}
              <strong>{prefs.gradeLevel}</strong> ·{" "}
              <strong>
                {prefs.explanationLanguage === "hinglish"
                  ? "Hinglish"
                  : "English"}
              </strong>{" "}
              explanations
            </span>
            <span className="text-xs font-medium text-indigo-700">
              Works with {langConfig.sampleBooksHint}
            </span>
          </div>
        </div>
      </section>

      {/* Continue Learning + Recent lessons */}
      <section className="mx-auto mt-12 max-w-6xl px-4 sm:px-6">
        <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
          <div className="min-w-0">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="text-xs font-bold tracking-wide text-indigo-600 uppercase">
                  Pick up where you left off
                </p>
                <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">
                  Continue Learning
                </h2>
              </div>
            </div>

            {continueChapter ? (
              <div className="mt-4 rounded-3xl border border-indigo-100 bg-gradient-to-br from-white to-indigo-50/70 p-5 shadow-lg shadow-indigo-100/60 sm:p-6">
                <div className="flex flex-wrap items-center gap-2">
                  <ChapterMeta chapter={continueChapter} />
                  {continueProgress?.completed && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                      <IconCheckCircle className="h-3.5 w-3.5" /> Completed
                    </span>
                  )}
                </div>
                <h3 className="mt-3 text-xl font-extrabold break-words text-slate-900">
                  {continueChapter.chapterTitle}
                </h3>
                <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-slate-600">
                  {continueChapter.summary30Sec}
                </p>
                <div className="mt-4">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                    <span>
                      {continueProgress?.completed
                        ? "Lesson complete"
                        : continueProgress?.currentStep !== undefined
                        ? `Lesson progress · ${STEP_LABELS[continueProgress.currentStep] || "Understand"}`
                        : "Ready to begin"}
                    </span>
                    <span>
                      {continueProgress?.completed
                        ? "6 / 6 steps"
                        : `${
                            (continueProgress?.currentStep ?? -1) + 1
                          } / 6 steps`}
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200/70">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500"
                      style={{
                        width: continueProgress?.completed
                          ? "100%"
                          : `${
                              ((continueProgress?.currentStep ?? -1) + 1) * (100 / 6)
                            }%`,
                      }}
                    />
                  </div>
                </div>
                <div className="mt-5 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenChapter(continueChapter.id)}
                    className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-700"
                  >
                    {continueProgress?.completed
                      ? "Review lesson"
                      : continueProgress?.lastOpenedAt
                      ? "Continue lesson"
                      : "Open lesson"}
                    <IconArrowRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={onStartLearning}
                    className="inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-white px-4 py-2.5 text-sm font-bold text-indigo-700 transition hover:bg-indigo-50"
                  >
                    <IconCamera className="h-4 w-4" />
                    Scan a new chapter
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-4 rounded-3xl border border-dashed border-indigo-200 bg-white p-6 text-center shadow-sm">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                  <IconBookOpen className="h-6 w-6" />
                </div>
                <h3 className="mt-3 text-lg font-extrabold text-slate-900">
                  Your first lesson starts here
                </h3>
                <p className="mx-auto mt-1.5 max-w-sm text-sm text-slate-600">
                  Scan a page from your own {langConfig.label} textbook. Your
                  lesson and progress will appear here.
                </p>
                <button
                  type="button"
                  onClick={onStartLearning}
                  className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-700"
                >
                  <IconCamera className="h-4 w-4" />
                  Scan your textbook
                </button>
              </div>
            )}
          </div>

          <div className="min-w-0">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="text-xs font-bold tracking-wide text-violet-600 uppercase">
                  Your library
                </p>
                <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">
                  Recent lessons
                </h2>
              </div>
              {chapters.length > 0 && (
                <span className="text-xs font-semibold text-slate-500">
                  {chapters.length} saved
                </span>
              )}
            </div>

            {recentChapters.length === 0 ? (
              <div className="mt-4 rounded-3xl border border-slate-200 bg-white p-6 text-sm text-slate-500 shadow-sm">
                No lessons yet. Scan a textbook page or try a sample chapter to
                see it here.
              </div>
            ) : (
              <div className="mt-4 space-y-2.5">
                {recentChapters.map((chapter) => {
                  const chapterProgress = progressMap[chapter.id];
                  return (
                    <div
                      key={chapter.id}
                      className="flex w-full items-center gap-1 rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:border-indigo-200 hover:shadow-md"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenChapter(chapter.id)}
                        className="flex min-w-0 flex-1 items-center justify-between gap-3 rounded-2xl px-4 py-3.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-slate-900">
                            {chapter.chapterTitle}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-2">
                            <ChapterMeta chapter={chapter} />
                            {chapterProgress?.completed && (
                              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                                Completed
                              </span>
                            )}
                          </div>
                        </div>
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-50 text-slate-500">
                          <IconArrowRight className="h-4 w-4" />
                        </span>
                      </button>
                      {onDeleteChapter && (
                        <button
                          type="button"
                          onClick={() => onDeleteChapter(chapter)}
                          aria-label={`Delete ${chapter.chapterTitle}`}
                          className="mr-2 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                        >
                          <IconX className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Learning progress */}
      <section className="mx-auto mt-12 max-w-6xl px-4 sm:px-6">
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold tracking-wide text-indigo-600 uppercase">
                Your real progress
              </p>
              <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">
                Learning progress
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Only your saved lessons and completed practice are counted.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenProgress}
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50/60 px-4 py-2.5 text-sm font-bold text-indigo-700 transition hover:bg-indigo-100"
            >
              <IconChart className="h-4 w-4" />
              Open my dashboard
              <IconArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-2xl bg-indigo-50/70 p-4">
              <p className="text-xs font-bold text-indigo-700">Lessons saved</p>
              <p className="mt-1 text-3xl font-extrabold text-slate-900">
                {stats.totalChapters}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                French {stats.summary.frenchChapters} · German{" "}
                {stats.summary.germanChapters}
              </p>
            </div>
            <div className="rounded-2xl bg-violet-50/70 p-4">
              <p className="text-xs font-bold text-violet-700">
                Lessons completed
              </p>
              <p className="mt-1 text-3xl font-extrabold text-slate-900">
                {stats.completedChapters}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                {stats.totalChapters > 0
                  ? `${stats.completionPercent}% of saved lessons`
                  : "No lessons yet"}
              </p>
            </div>
            <div className="rounded-2xl bg-emerald-50/70 p-4">
              <p className="text-xs font-bold text-emerald-700">
                Practice accuracy
              </p>
              <p className="mt-1 text-3xl font-extrabold text-slate-900">
                {hasAttempts ? `${stats.summary.averagePercent}%` : "—"}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                {hasAttempts ? "Across your checked work" : "No checks yet"}
              </p>
            </div>
            <div className="rounded-2xl bg-amber-50/70 p-4">
              <p className="text-xs font-bold text-amber-700">
                Topics to revise
              </p>
              <p className="mt-1 text-3xl font-extrabold text-slate-900">
                {stats.summary.weakSpots.length}
              </p>
              <p className="mt-1 truncate text-[11px] text-slate-500">
                {stats.summary.weakSpots[0]?.label || "Nothing flagged yet"}
              </p>
            </div>
          </div>

          {stats.totalChapters > 0 && (
            <div className="mt-5">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>Completed chapters</span>
                <span>
                  {stats.completedChapters} / {stats.totalChapters}
                </span>
              </div>
              <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all"
                  style={{ width: `${stats.completionPercent}%` }}
                />
              </div>
            </div>
          )}
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="mx-auto mt-14 max-w-6xl px-4 sm:px-6">
        <div className="text-center">
          <p className="text-xs font-bold tracking-wide text-violet-600 uppercase">
            Simple by design
          </p>
          <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            How LessonLens works
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-sm text-slate-600">
            Four simple steps from a textbook photo to a confident, exam-ready
            student.
          </p>
        </div>

        <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: <IconCamera className="h-5 w-5" />,
              step: "Step 1",
              title: "Scan your textbook",
              text: "Take a photo or upload 1–5 pages from your own textbook. LessonLens reads the actual chapter.",
            },
            {
              icon: <IconBookOpen className="h-5 w-5" />,
              step: "Step 2",
              title: "Understand step by step",
              text: "Learn the concept, vocabulary and grammar — one clear idea at a time, with examples and audio.",
            },
            {
              icon: <IconPen className="h-5 w-5" />,
              step: "Step 3",
              title: "Practise with feedback",
              text: "Answer chapter-based questions and get instant explanations for every answer.",
            },
            {
              icon: <IconChart className="h-5 w-5" />,
              step: "Step 4",
              title: "Track real progress",
              text: "See completed chapters, practice history and topics to revise in your learning dashboard.",
            },
          ].map((item) => (
            <div
              key={item.step}
              className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-lg hover:shadow-indigo-100"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-500 text-white shadow-md shadow-indigo-200">
                  {item.icon}
                </span>
                <span className="text-[11px] font-extrabold tracking-wide text-indigo-400 uppercase">
                  {item.step}
                </span>
              </div>
              <h3 className="mt-4 text-base font-extrabold text-slate-900">
                {item.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                {item.text}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Practice snapshot / CTA */}
      <section className="mx-auto mt-14 max-w-6xl px-4 sm:px-6">
        <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-indigo-600 to-violet-600 px-6 py-8 text-white shadow-xl shadow-indigo-200 sm:px-10 sm:py-10">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-xl">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-bold">
                <IconSparkles className="h-4 w-4" />
                Ready when you are
              </span>
              <h2 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
                Turn your next textbook page into a real lesson.
              </h2>
              <p className="mt-2 text-sm text-indigo-100">
                Pick French or German, choose your class, and start with your
                own book. Your progress is saved as you learn.
              </p>
            </div>
            <button
              type="button"
              onClick={onStartLearning}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl bg-white px-6 py-4 text-base font-extrabold text-indigo-700 shadow-lg transition hover:bg-indigo-50 active:scale-[0.99]"
            >
              Start Learning
              <IconArrowRight className="h-5 w-5" />
            </button>
          </div>
        </div>
      </section>

      {/* Recent practice chip list (real data) */}
      {attempts.length > 0 && (
        <section className="mx-auto mt-10 max-w-6xl px-4 sm:px-6">
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-lg font-extrabold text-slate-900">
              Latest practice
            </h2>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
              {[...attempts]
                .sort(
                  (a, b) =>
                    new Date(b.createdAt).getTime() -
                    new Date(a.createdAt).getTime()
                )
                .slice(0, 2)
                .map((attempt) => {
                  const pct =
                    attempt.maxScore > 0
                      ? Math.round((attempt.score / attempt.maxScore) * 100)
                      : 0;
                  return (
                    <div
                      key={attempt.id}
                      className="flex min-w-0 items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 px-4 py-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-900">
                          {attempt.chapterTitle}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {PRACTICE_MODE_LABELS[attempt.mode] || "Practice"} ·{" "}
                          {new Date(attempt.createdAt).toLocaleDateString("en-IN")}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-xl px-2.5 py-1 text-xs font-extrabold ${
                          pct >= 75
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {attempt.score}/{attempt.maxScore}
                      </span>
                    </div>
                  );
                })}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
