"use client";

import React, { useState } from "react";
import { IconPen, IconTarget } from "@/components/AppIcons";
import { ExamPracticePanel } from "@/components/ExamPracticePanel";
import { QuickPractice } from "@/components/QuickPractice";
import type { ChapterLesson } from "@/lib/schemas";
import type { QuotaStatus } from "@/lib/usageLimits";

interface PracticeModeProps {
  lesson: ChapterLesson;
  onQuotaUpdate?: (quota: QuotaStatus) => void;
}

export function PracticeMode({ lesson, onQuotaUpdate }: PracticeModeProps) {
  const [tab, setTab] = useState<"quick" | "exam">("quick");

  return (
    <div className="space-y-5 pb-10">
      <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold tracking-wide text-violet-600 uppercase">
              Practice mode
            </p>
            <h2 className="mt-0.5 text-xl font-extrabold tracking-tight text-slate-900">
              {lesson.chapterTitle}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Answer questions from your scanned chapter and get instant
              feedback.
            </p>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Practice mode options"
          className="mt-4 grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-100 p-1.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === "quick"}
            onClick={() => setTab("quick")}
            className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-extrabold transition sm:text-sm ${
              tab === "quick"
                ? "bg-white text-indigo-700 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <IconTarget className="h-4 w-4" />
            Quick Practice
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "exam"}
            onClick={() => setTab("exam")}
            className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-extrabold transition sm:text-sm ${
              tab === "exam"
                ? "bg-white text-indigo-700 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <IconPen className="h-4 w-4" />
            Exam Checker &amp; Notebook
          </button>
        </div>
      </section>

      {tab === "quick" ? (
        <QuickPractice key={lesson.id} lesson={lesson} />
      ) : (
        <ExamPracticePanel
          key={lesson.id}
          lesson={lesson}
          onQuotaUpdate={onQuotaUpdate}
        />
      )}
    </div>
  );
}
