"use client";

import Link from "next/link";
import React, { useEffect, useMemo, useState } from "react";
import {
  IconArrowLeft,
  IconArrowRight,
  IconChart,
  IconCheckCircle,
  IconLightbulb,
  IconPen,
  IconRotate,
  IconTarget,
} from "@/components/AppIcons";
import { APP_CONFIG } from "@/lib/appConfig";
import { LANGUAGE_CONFIG } from "@/lib/languages";
import {
  readLessonProgress,
  type LessonProgressMap,
} from "@/lib/lessonProgress";
import { PRACTICE_MODE_LABELS } from "@/lib/practice";
import {
  clearLocalAttempts,
  readLocalAttempts,
} from "@/lib/progressLocal";
import {
  computeProgressSummary,
  type PracticeAttemptRecord,
  type ProgressSummary,
} from "@/lib/progressUtils";
import type { ChapterLesson } from "@/lib/schemas";

const CHAPTERS_STORAGE_KEY = "cbse_lang_saved_chapters_v2";

function readLocalChapters(): ChapterLesson[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(CHAPTERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ChapterLesson[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function mergeChapters(
  cloudChapters: ChapterLesson[],
  localChapters: ChapterLesson[]
): ChapterLesson[] {
  const merged = [...cloudChapters];
  for (const item of localChapters) {
    if (!merged.some((chapter) => chapter.id === item.id)) {
      merged.push(item);
    }
  }
  return merged;
}

interface DashboardState {
  summary: ProgressSummary | null;
  chapters: ChapterLesson[];
  progressMap: LessonProgressMap;
  attempts: PracticeAttemptRecord[];
  sourceLabel: string;
  isLocalMode: boolean;
  loading: boolean;
}

export default function ProgressPage() {
  const [state, setState] = useState<DashboardState>({
    summary: null,
    chapters: [],
    progressMap: {},
    attempts: [],
    sourceLabel: "Loading…",
    isLocalMode: true,
    loading: true,
  });
  const [copiedWhatsapp, setCopiedWhatsapp] = useState(false);

  useEffect(() => {
    let active = true;

    (async () => {
      const localChapters = readLocalChapters();
      const localAttempts = readLocalAttempts();
      const progressMap = readLessonProgress();
      const localQuickPractice = localAttempts.filter(
        (attempt) => attempt.mode === "quick_practice"
      );

      try {
        const res = await fetch("/api/progress");
        if (res.ok) {
          const data = await res.json();
          if (data.authenticated && data.summary) {
            if (!active) return;
            const cloudSummary = data.summary as ProgressSummary;

            let cloudChapters: ChapterLesson[] = [];
            try {
              const chRes = await fetch("/api/chapters");
              if (chRes.ok) {
                const chData = await chRes.json();
                if (Array.isArray(chData.chapters)) {
                  cloudChapters = chData.chapters as ChapterLesson[];
                }
              }
            } catch {
              // Keep local chapters if cloud chapters cannot load
            }

            const chapters = mergeChapters(cloudChapters, localChapters);
            const combinedRecent = [
              ...cloudSummary.recentAttempts,
              ...localQuickPractice.filter(
                (local) =>
                  !cloudSummary.recentAttempts.some(
                    (cloud) => cloud.id === local.id
                  )
              ),
            ].sort(
              (a, b) =>
                new Date(b.createdAt).getTime() -
                new Date(a.createdAt).getTime()
            );

            // Preserve the existing behaviour: show local attempts until a
            // cloud attempt exists.
            if (
              cloudSummary.totalAttempts === 0 &&
              localAttempts.length > 0
            ) {
              const localSummary = computeProgressSummary(
                chapters.map((chapter) => ({
                  subjectLanguage: chapter.subjectLanguage || "french",
                })),
                localAttempts
              );
              if (!active) return;
              setState({
                summary: localSummary,
                chapters,
                progressMap,
                attempts: localAttempts
                  .slice()
                  .sort(
                    (a, b) =>
                      new Date(b.createdAt).getTime() -
                      new Date(a.createdAt).getTime()
                  ),
                sourceLabel: `Signed in (${data.userEmail || "Account"}) · showing local attempts until you complete a cloud check`,
                isLocalMode: false,
                loading: false,
              });
              return;
            }

            if (!active) return;
            setState({
              summary: {
                ...cloudSummary,
                recentAttempts: combinedRecent.slice(0, 20),
              },
              chapters,
              progressMap,
              attempts: combinedRecent,
              sourceLabel: `Synced to cloud (${data.userEmail || "Account"})${
                localQuickPractice.length > 0
                  ? " + quick practice on this device"
                  : ""
              }`,
              isLocalMode: false,
              loading: false,
            });
            return;
          }
        }
      } catch {
        // Fall back to local dashboard
      }

      if (!active) return;
      const localSummary = computeProgressSummary(
        localChapters.map((chapter) => ({
          subjectLanguage: chapter.subjectLanguage || "french",
        })),
        localAttempts
      );
      const sortedAttempts = [...localAttempts].sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      setState({
        summary: localSummary,
        chapters: localChapters,
        progressMap,
        attempts: sortedAttempts,
        sourceLabel: "This browser · saved on this device",
        isLocalMode: true,
        loading: false,
      });
    })();

    return () => {
      active = false;
    };
  }, []);

  const {
    summary,
    chapters,
    progressMap,
    attempts,
    sourceLabel,
    isLocalMode,
    loading,
  } = state;

  const chapterStats = useMemo(() => {
    const total = chapters.length;
    const completed = chapters.filter(
      (chapter) => progressMap[chapter.id]?.completed
    );
    const inProgress = chapters.filter(
      (chapter) =>
        progressMap[chapter.id]?.lastOpenedAt &&
        !progressMap[chapter.id]?.completed
    );
    const french = chapters.filter(
      (chapter) => (chapter.subjectLanguage || "french") === "french"
    ).length;
    const german = chapters.filter(
      (chapter) => chapter.subjectLanguage === "german"
    ).length;
    const percent = total > 0 ? Math.round((completed.length / total) * 100) : 0;
    return { total, completed, inProgress, french, german, percent };
  }, [chapters, progressMap]);

  const recentChapters = useMemo(
    () =>
      [...chapters].sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      ),
    [chapters]
  );

  const hasAttempts = (summary?.totalAttempts || 0) > 0;
  const topWeak = summary?.weakSpots[0];

  const handleCopyWhatsApp = async () => {
    if (!summary) return;
    const topWeakLabel =
      summary.weakSpots[0]?.label || "None yet — great accuracy!";
    const text = [
      `*${APP_CONFIG.name} — Learning Progress Update*`,
      `Chapters saved: ${chapterStats.total} (French: ${chapterStats.french}, German: ${chapterStats.german})`,
      `Lessons completed: ${chapterStats.completed.length}`,
      `Practice checks completed: ${summary.totalAttempts}`,
      `Average score: ${
        summary.totalAttempts > 0 ? `${summary.averagePercent}%` : "Not enough data yet"
      }`,
      `Top focus area: ${topWeakLabel}`,
    ].join("\n");

    try {
      await navigator.clipboard.writeText(text);
      setCopiedWhatsapp(true);
      setTimeout(() => setCopiedWhatsapp(false), 2500);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const handleClearLocal = () => {
    clearLocalAttempts();
    const localChapters = readLocalChapters();
    const nextAttempts: PracticeAttemptRecord[] = [];
    setState((prev) => ({
      ...prev,
      summary: computeProgressSummary(
        localChapters.map((chapter) => ({
          subjectLanguage: chapter.subjectLanguage || "french",
        })),
        nextAttempts
      ),
      attempts: nextAttempts,
      sourceLabel: "This browser · saved on this device",
    }));
  };

  const maxTagCount = summary?.weakSpots[0]?.count || 1;

  return (
    <div className="min-h-screen bg-[#fbfaff] px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-5xl space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-3 py-1 text-xs font-bold text-white">
                <IconChart className="h-3.5 w-3.5" />
                {APP_CONFIG.name} · Learning Dashboard
              </span>
              <span className="text-xs font-medium text-slate-500">
                {sourceLabel}
              </span>
            </div>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              My Learning Dashboard
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-600">
              Your real progress: saved and completed chapters, practice
              history, and topics to revise. Nothing here is made up.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {summary && hasAttempts && (
              <button
                type="button"
                onClick={handleCopyWhatsApp}
                className="rounded-xl bg-emerald-600 px-3.5 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
              >
                {copiedWhatsapp ? "Copied summary ✓" : "Copy progress summary"}
              </button>
            )}
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <IconArrowLeft className="h-3.5 w-3.5" />
              Back to LessonLens
            </Link>
          </div>
        </div>

        {loading || !summary ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((item) => (
              <div
                key={item}
                className="h-28 animate-pulse rounded-3xl border border-slate-200 bg-white"
              />
            ))}
          </div>
        ) : (
          <>
            {/* KPI cards */}
            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-indigo-700">
                    Chapters saved
                  </p>
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                    <IconPen className="h-4 w-4" />
                  </span>
                </div>
                <p className="mt-2 text-3xl font-extrabold text-slate-900">
                  {chapterStats.total}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  French {chapterStats.french} · German {chapterStats.german}
                </p>
              </div>

              <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-violet-700">
                    Lessons completed
                  </p>
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                    <IconCheckCircle className="h-4 w-4" />
                  </span>
                </div>
                <p className="mt-2 text-3xl font-extrabold text-slate-900">
                  {chapterStats.completed.length}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  {chapterStats.total > 0
                    ? `${chapterStats.percent}% of saved chapters`
                    : "No chapters saved yet"}
                </p>
              </div>

              <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-emerald-700">
                    Practice accuracy
                  </p>
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                    <IconTarget className="h-4 w-4" />
                  </span>
                </div>
                <p
                  className={`mt-2 text-3xl font-extrabold ${
                    hasAttempts
                      ? summary.averagePercent >= 75
                        ? "text-emerald-600"
                        : "text-amber-600"
                      : "text-slate-400"
                  }`}
                >
                  {hasAttempts ? `${summary.averagePercent}%` : "—"}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  {hasAttempts
                    ? `Across ${summary.totalAttempts} practice check${
                        summary.totalAttempts > 1 ? "s" : ""
                      }`
                    : "Complete a practice check to see your score"}
                </p>
              </div>

              <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-amber-700">
                    Topics to revise
                  </p>
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                    <IconLightbulb className="h-4 w-4" />
                  </span>
                </div>
                <p className="mt-2 text-3xl font-extrabold text-slate-900">
                  {summary.weakSpots.length}
                </p>
                <p className="mt-1 truncate text-[11px] text-slate-500">
                  {topWeak?.label || "Nothing flagged yet"}
                </p>
              </div>
            </section>

            {/* Overall completion bar */}
            {chapterStats.total > 0 && (
              <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between text-xs font-bold text-slate-600">
                  <span>Lesson completion</span>
                  <span>
                    {chapterStats.completed.length} / {chapterStats.total}{" "}
                    chapters
                  </span>
                </div>
                <div className="mt-2.5 h-3 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all"
                    style={{ width: `${chapterStats.percent}%` }}
                  />
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  A chapter counts as completed only when you mark it complete
                  at the end of its guided lesson.
                </p>
              </section>
            )}

            {/* Recent lessons */}
            <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">
                    Recent lessons
                  </h2>
                  <p className="text-xs text-slate-500">
                    Open any saved chapter to continue learning.
                  </p>
                </div>
                <Link
                  href="/"
                  className="rounded-xl border border-indigo-200 bg-indigo-50/60 px-3 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
                >
                  + Scan a new chapter
                </Link>
              </div>

              {recentChapters.length === 0 ? (
                <div className="mt-4 rounded-2xl bg-slate-50 p-5 text-sm text-slate-600">
                  No lessons yet. Go to the home page and scan your first
                  textbook page to start learning.
                </div>
              ) : (
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {recentChapters.slice(0, 6).map((chapter) => {
                    const progress = progressMap[chapter.id];
                    const lang =
                      LANGUAGE_CONFIG[chapter.subjectLanguage || "french"];
                    return (
                      <Link
                        key={chapter.id}
                        href={`/?open=${encodeURIComponent(chapter.id)}`}
                        className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 transition hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md"
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700">
                              {lang.label}
                            </span>
                            <span className="text-[11px] font-semibold text-slate-500">
                              Class {chapter.gradeLevel}
                            </span>
                            {progress?.completed ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                                <IconCheckCircle className="h-3 w-3" />
                                Completed
                              </span>
                            ) : progress?.lastOpenedAt ? (
                              <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-700">
                                In progress
                              </span>
                            ) : (
                              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">
                                Not started
                              </span>
                            )}
                          </div>
                          <p className="mt-2 line-clamp-2 text-sm font-extrabold text-slate-900">
                            {chapter.chapterTitle}
                          </p>
                        </div>
                        <div className="mt-3 flex items-center justify-between text-xs font-bold text-indigo-700">
                          <span>
                            {progress?.completed
                              ? "Review lesson"
                              : progress?.lastOpenedAt
                              ? `Continue from step ${(progress.currentStep ?? 0) + 1}`
                              : "Start lesson"}
                          </span>
                          <IconArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </section>

            <div className="grid gap-6 lg:grid-cols-2">
              {/* Completed chapters */}
              <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                <h2 className="text-lg font-extrabold text-slate-900">
                  Completed chapters
                </h2>
                <p className="text-xs text-slate-500">
                  Chapters you marked complete in the guided lesson.
                </p>
                {chapterStats.completed.length === 0 ? (
                  <div className="mt-4 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-5 text-sm text-slate-600">
                    No completed chapters yet. Finish the six guided steps and
                    press <strong>Mark lesson complete</strong>.
                  </div>
                ) : (
                  <ul className="mt-4 space-y-2.5">
                    {chapterStats.completed.map((chapter) => {
                      const completedAt =
                        progressMap[chapter.id]?.completedAt;
                      return (
                        <li
                          key={chapter.id}
                          className="flex items-start justify-between gap-3 rounded-2xl border border-emerald-100 bg-emerald-50/40 px-4 py-3"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-slate-900">
                              {chapter.chapterTitle}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-500">
                              {LANGUAGE_CONFIG[
                                chapter.subjectLanguage || "french"
                              ].label}{" "}
                              · Class {chapter.gradeLevel}
                              {completedAt
                                ? ` · Completed ${new Date(
                                    completedAt
                                  ).toLocaleDateString("en-IN")}`
                                : ""}
                            </p>
                          </div>
                          <IconCheckCircle className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" />
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              {/* Topics to revise */}
              <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                <h2 className="text-lg font-extrabold text-slate-900">
                  Topics to revise
                </h2>
                <p className="text-xs text-slate-500">
                  Based on mistakes from your practice checks.
                </p>
                {summary.weakSpots.length === 0 ? (
                  <div className="mt-4 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-5 text-sm text-slate-600">
                    No weak topics recorded yet. Complete a practice check and
                    any mistakes will be listed here with a revision tip.
                  </div>
                ) : (
                  <div className="mt-4 space-y-4">
                    {summary.weakSpots.map((spot) => {
                      const widthPct = Math.max(
                        15,
                        Math.round((spot.count / maxTagCount) * 100)
                      );
                      return (
                        <div key={spot.tag} className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-bold text-slate-900">
                              {spot.label}
                            </span>
                            <span className="shrink-0 font-bold text-rose-700">
                              {spot.count} mistake{spot.count > 1 ? "s" : ""}
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-rose-400"
                              style={{ width: `${widthPct}%` }}
                            />
                          </div>
                          <p className="text-xs text-slate-600">{spot.tip}</p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>

            {/* Practice history */}
            <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">
                    Practice history
                  </h2>
                  <p className="text-xs text-slate-500">
                    Every real quiz and teacher check you completed.
                  </p>
                </div>
                {isLocalMode && attempts.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearLocal}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-rose-600"
                  >
                    <IconRotate className="h-3.5 w-3.5" />
                    Clear local history
                  </button>
                )}
              </div>

              {attempts.length === 0 ? (
                <div className="mt-4 rounded-2xl bg-slate-50 p-5 text-sm text-slate-600">
                  No practice history yet. Open a chapter, go to{" "}
                  <strong>Practice</strong>, and answer the questions to see
                  your real scores here.
                </div>
              ) : (
                <div className="mt-4 space-y-3">
                  {attempts.slice(0, 15).map((attempt) => {
                    const pct =
                      attempt.maxScore > 0
                        ? Math.round((attempt.score / attempt.maxScore) * 100)
                        : 0;
                    const langLabel =
                      LANGUAGE_CONFIG[attempt.subjectLanguage || "french"].label;
                    const modeLabel =
                      PRACTICE_MODE_LABELS[attempt.mode] || "Practice check";
                    return (
                      <div
                        key={attempt.id}
                        className="rounded-2xl border border-slate-200 bg-slate-50/60 px-4 py-3.5 text-xs"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <span className="text-sm font-extrabold text-slate-900">
                              {attempt.chapterTitle}
                            </span>
                            <p className="mt-0.5 text-[11px] text-slate-500">
                              {langLabel} · Class {attempt.gradeLevel} ·{" "}
                              {modeLabel} ·{" "}
                              {new Date(attempt.createdAt).toLocaleDateString(
                                "en-IN"
                              )}
                            </p>
                          </div>
                          <span
                            className={`shrink-0 rounded-xl px-2.5 py-1 text-xs font-extrabold ${
                              pct >= 75
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {attempt.score} / {attempt.maxScore} ({pct}%)
                          </span>
                        </div>
                        {attempt.overallVerdict && (
                          <p className="mt-1.5 text-slate-700">
                            {attempt.overallVerdict}
                          </p>
                        )}
                        {attempt.nextStepTip && (
                          <p className="mt-1 text-indigo-800">
                            <strong>Next step:</strong> {attempt.nextStepTip}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}
