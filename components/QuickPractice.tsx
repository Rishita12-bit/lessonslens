"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  IconArrowRight,
  IconCheckCircle,
  IconLightbulb,
  IconPen,
  IconRotate,
  IconTarget,
} from "@/components/AppIcons";
import { SpecialCharBar } from "@/components/SpecialCharBar";
import { LANGUAGE_CONFIG } from "@/lib/languages";
import {
  buildInteractiveQuestions,
  checkAnswer,
  formatResponseAnswer,
  saveQuickPracticeAttempt,
  type CheckResult,
  type PracticeKind,
} from "@/lib/practice";
import type { ChapterLesson } from "@/lib/schemas";

interface QuickPracticeProps {
  lesson: ChapterLesson;
}

interface AnswerState {
  optionIndex?: number;
  text?: string;
  checked?: boolean;
  correct?: boolean;
  result?: CheckResult;
}

const KIND_LABELS: Record<PracticeKind, string> = {
  mcq: "Multiple choice",
  fill_blank: "Fill in the blank",
  vocabulary: "Vocabulary",
  short_answer: "Short answer",
};

function getInitialState() {
  return {
    index: 0,
    responses: {} as Record<string, AnswerState>,
    showResults: false,
    savedNotice: false,
  };
}

export function QuickPractice({ lesson }: QuickPracticeProps) {
  const langConfig = LANGUAGE_CONFIG[lesson.subjectLanguage || "french"];
  const questions = useMemo(() => buildInteractiveQuestions(lesson), [lesson]);
  const initial = useMemo(() => getInitialState(), []);
  const [index, setIndex] = useState(initial.index);
  const [responses, setResponses] = useState<Record<string, AnswerState>>(
    initial.responses
  );
  const [showResults, setShowResults] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const savedRef = useRef(false);

  const passed = questions.filter(
    (question) => responses[question.id]?.correct
  ).length;
  const maxScore = questions.length;

  useEffect(() => {
    if (!showResults || savedRef.current || questions.length === 0) return;
    savedRef.current = true;
    const results = questions.map((question) => ({
      question,
      correct: Boolean(responses[question.id]?.correct),
    }));
    saveQuickPracticeAttempt({ lesson, questions, results });
    setSavedNotice(true);
  }, [lesson, questions, responses, showResults]);

  if (questions.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
        This chapter does not have practice questions yet. Scan the chapter
        again to generate fresh questions.
      </div>
    );
  }

  const safeIndex = Math.min(index, questions.length - 1);
  const current = questions[safeIndex];
  const answer = responses[current.id] || {};
  const isAnswered = Boolean(answer.checked);

  const setAnswer = (next: AnswerState) => {
    if (isAnswered) return;
    setResponses((prev) => ({
      ...prev,
      [current.id]: { ...prev[current.id], ...next, checked: false, correct: undefined, result: undefined },
    }));
  };

  const handleCheck = () => {
    if (isAnswered) return;
    if (current.kind === "mcq") {
      if (answer.optionIndex === undefined) return;
    } else if (!answer.text?.trim()) {
      return;
    }
    const result = checkAnswer(current, {
      optionIndex: answer.optionIndex,
      text: answer.text,
    });
    setResponses((prev) => ({
      ...prev,
      [current.id]: {
        ...prev[current.id],
        checked: true,
        correct: result.correct,
        result,
      },
    }));
  };

  const handleRetryQuestion = () => {
    setResponses((prev) => ({
      ...prev,
      [current.id]: {},
    }));
  };

  const handleNext = () => {
    if (safeIndex < questions.length - 1) {
      setIndex(safeIndex + 1);
    } else {
      setShowResults(true);
    }
  };

  const handleRetryAll = () => {
    setIndex(0);
    setResponses({});
    setShowResults(false);
    setSavedNotice(false);
    savedRef.current = false;
  };

  const handleInsertChar = (char: string) => {
    if (isAnswered) return;
    setAnswer({ text: (answer.text || "") + char });
  };

  if (showResults) {
    const percent = maxScore > 0 ? Math.round((passed / maxScore) * 100) : 0;
    const missed = questions.length - passed;
    return (
      <div className="space-y-5">
        <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-indigo-100/50">
          <div className="bg-gradient-to-r from-indigo-600 via-indigo-600 to-violet-600 px-5 py-6 text-white sm:px-7">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs font-bold tracking-wide text-indigo-200 uppercase">
                  Practice complete
                </p>
                <h2 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
                  {percent >= 80
                    ? "Excellent work! 🎉"
                    : percent >= 50
                    ? "Good effort! Keep going."
                    : "Let's revise and try again."}
                </h2>
                <p className="mt-1 text-sm text-indigo-100">
                  {lesson.chapterTitle}
                </p>
              </div>
              <div className="rounded-2xl bg-white/15 px-5 py-3 text-center">
                <p className="text-3xl font-extrabold">
                  {passed} / {maxScore}
                </p>
                <p className="text-xs font-bold text-indigo-100">
                  {percent}% correct
                </p>
              </div>
            </div>
          </div>

          <div className="grid gap-3 p-5 sm:grid-cols-3 sm:p-7">
            <div className="rounded-2xl bg-emerald-50 p-4">
              <p className="text-xs font-bold text-emerald-700">Correct</p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">
                {passed}
              </p>
            </div>
            <div className="rounded-2xl bg-rose-50 p-4">
              <p className="text-xs font-bold text-rose-700">To revise</p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">
                {missed}
              </p>
            </div>
            <div className="rounded-2xl bg-indigo-50 p-4">
              <p className="text-xs font-bold text-indigo-700">Saved</p>
              <p className="mt-1 text-sm font-bold text-slate-900">
                {savedNotice
                  ? "Added to your practice history"
                  : "Saving your result…"}
              </p>
            </div>
          </div>
        </section>

        <section className="space-y-3">
          <h3 className="text-lg font-extrabold text-slate-900">
            Answer review
          </h3>
          {questions.map((question, qIdx) => {
            const state = responses[question.id] || {};
            const result = state.result;
            return (
              <div
                key={question.id}
                className={`rounded-2xl border p-4 shadow-sm ${
                  state.correct
                    ? "border-emerald-200 bg-emerald-50/40"
                    : "border-rose-200 bg-rose-50/40"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    Question {qIdx + 1} · {KIND_LABELS[question.kind]}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-extrabold ${
                      state.correct
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-rose-100 text-rose-800"
                    }`}
                  >
                    {state.correct ? "Correct ✓" : "Incorrect"}
                  </span>
                </div>
                <p className="mt-1.5 text-sm font-bold text-slate-900">
                  {question.prompt}
                </p>
                <p className="mt-2 text-xs text-slate-700">
                  <strong>Your answer:</strong>{" "}
                  {formatResponseAnswer(question, {
                    optionIndex: state.optionIndex,
                    text: state.text,
                  })}
                </p>
                {!state.correct && (
                  <p className="mt-1 text-xs font-bold text-emerald-800">
                    Correct answer: {result?.correctAnswer || question.modelAnswer}
                  </p>
                )}
                <p className="mt-1.5 rounded-xl bg-white/80 px-3 py-2 text-xs text-slate-700">
                  <strong>Why:</strong> {result?.explanation || question.explanation}
                </p>
              </div>
            );
          })}
        </section>

        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={handleRetryAll}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-5 py-3.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-indigo-700"
          >
            <IconRotate className="h-4 w-4" />
            Retry practice
          </button>
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="rounded-2xl border border-slate-200 bg-white px-5 py-3.5 text-sm font-extrabold text-slate-700 hover:bg-slate-50"
          >
            Back to top
          </button>
        </div>
      </div>
    );
  }

  const progressPercent = ((safeIndex + 1) / questions.length) * 100;
  const isTextQuestion = current.kind !== "mcq";
  const inputValue = answer.text || "";

  return (
    <div className="space-y-4">
      {/* Progress */}
      <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-600">
          <span>
            Question {safeIndex + 1} of {questions.length}
          </span>
          <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-indigo-700">
            {KIND_LABELS[current.kind]} · {current.sectionLabel}
          </span>
        </div>
        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {questions.map((question, qIdx) => {
            const state = responses[question.id];
            return (
              <span
                key={question.id}
                title={`Question ${qIdx + 1}`}
                className={`h-2.5 w-5 rounded-full ${
                  qIdx === safeIndex
                    ? "bg-indigo-600"
                    : state?.checked
                    ? state.correct
                      ? "bg-emerald-400"
                      : "bg-rose-400"
                    : "bg-slate-200"
                }`}
              />
            );
          })}
        </div>
      </div>

      {/* Question card */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        {current.passage && (
          <blockquote className="mb-4 rounded-2xl border-l-4 border-indigo-500 bg-indigo-50/50 p-3.5 text-sm leading-relaxed text-slate-800">
            {current.passage}
          </blockquote>
        )}

        <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-indigo-600 uppercase">
          {current.kind === "short_answer" ? (
            <IconPen className="h-4 w-4" />
          ) : (
            <IconTarget className="h-4 w-4" />
          )}
          {KIND_LABELS[current.kind]}
        </div>
        {current.instruction && (
          <p className="mt-1 text-xs font-medium text-slate-500">
            {current.instruction}
          </p>
        )}
        <h2 className="mt-2 text-lg leading-snug font-extrabold text-slate-900 sm:text-xl">
          {current.prompt}
        </h2>

        {current.clues && current.clues.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            <span className="text-xs font-bold text-slate-500">Clues:</span>
            {current.clues.map((clue, idx) => (
              <span
                key={idx}
                className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700"
              >
                {clue}
              </span>
            ))}
          </div>
        )}

        {current.kind === "mcq" && current.options && (
          <div className="mt-4 grid gap-2.5">
            {current.options.map((option, optIdx) => {
              const isSelected = answer.optionIndex === optIdx;
              const isCorrectOption =
                optIdx === current.correctOptionIndex;
              let optionClass =
                "border-slate-200 bg-white text-slate-800 hover:border-indigo-300 hover:bg-indigo-50/40";
              if (isAnswered) {
                if (isCorrectOption) {
                  optionClass =
                    "border-emerald-400 bg-emerald-50 text-emerald-900";
                } else if (isSelected) {
                  optionClass = "border-rose-300 bg-rose-50 text-rose-800";
                } else {
                  optionClass =
                    "border-slate-200 bg-slate-50 text-slate-500";
                }
              } else if (isSelected) {
                optionClass =
                  "border-indigo-500 bg-indigo-50 text-indigo-800 ring-2 ring-indigo-100";
              }
              return (
                <button
                  key={optIdx}
                  type="button"
                  disabled={isAnswered}
                  onClick={() => setAnswer({ optionIndex: optIdx })}
                  className={`flex items-center gap-3 rounded-2xl border px-4 py-3 text-left text-sm font-semibold transition disabled:cursor-default ${optionClass}`}
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-xs font-extrabold shadow-sm">
                    {String.fromCharCode(65 + optIdx)}
                  </span>
                  <span className="flex-1">{option}</span>
                  {isAnswered && isCorrectOption && (
                    <span className="font-extrabold text-emerald-600">✓</span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {isTextQuestion && (
          <div className="mt-4">
            {!isAnswered && (
              <div className="mb-2">
                <SpecialCharBar
                  label={langConfig.specialCharsLabel}
                  chars={langConfig.specialChars}
                  onInsert={handleInsertChar}
                />
              </div>
            )}
            {current.kind === "short_answer" ? (
              <textarea
                rows={current.section === "B" ? 4 : 2}
                value={inputValue}
                disabled={isAnswered}
                onChange={(e) => setAnswer({ text: e.target.value })}
                placeholder={langConfig.answerPlaceholder}
                className="w-full rounded-2xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 focus:outline-none disabled:bg-slate-50"
              />
            ) : (
              <input
                type="text"
                value={inputValue}
                disabled={isAnswered}
                onChange={(e) => setAnswer({ text: e.target.value })}
                placeholder={
                  current.kind === "fill_blank"
                    ? "Type the missing word(s)…"
                    : `Type the ${langConfig.label} word…`
                }
                className="w-full rounded-2xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 focus:outline-none disabled:bg-slate-50"
              />
            )}
            <p className="mt-1.5 text-[11px] text-slate-500">
              Your answer is compared with the model answer. For detailed
              writing feedback, use the Exam Checker tab.
            </p>
          </div>
        )}

        {current.hint && !isAnswered && (
          <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900">
            <strong>Hint:</strong> {current.hint}
          </p>
        )}

        {!isAnswered && (
          <button
            type="button"
            onClick={handleCheck}
            disabled={
              current.kind === "mcq"
                ? answer.optionIndex === undefined
                : !inputValue.trim()
            }
            className="mt-4 inline-flex items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-5 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            Check answer
          </button>
        )}

        {isAnswered && answer.result && (
          <div
            role="status"
            className={`mt-4 rounded-2xl border p-4 ${
              answer.correct
                ? "border-emerald-200 bg-emerald-50 text-emerald-950"
                : "border-rose-200 bg-rose-50 text-rose-950"
            }`}
          >
            <div className="flex items-start gap-2.5">
              {answer.correct ? (
                <IconCheckCircle className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
              ) : (
                <IconLightbulb className="mt-0.5 h-5 w-5 shrink-0 text-rose-500" />
              )}
              <div>
                <p className="text-sm font-extrabold">
                  {answer.correct ? "Correct! Well done." : "Not quite. Here is the fix."}
                </p>
                <p className="mt-1 text-xs font-bold">
                  Correct answer:{" "}
                  {answer.result.correctAnswer || current.modelAnswer}
                </p>
                <p className="mt-1 text-xs text-slate-700">
                  {answer.result.explanation || current.explanation}
                </p>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              {!answer.correct && (
                <button
                  type="button"
                  onClick={handleRetryQuestion}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  <IconRotate className="h-3.5 w-3.5" />
                  Try this question again
                </button>
              )}
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-indigo-700"
              >
                {safeIndex === questions.length - 1
                  ? "See my results"
                  : "Next question"}
                <IconArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
