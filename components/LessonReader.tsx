"use client";

import React, {
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import {
  IconArrowLeft,
  IconArrowRight,
  IconBookOpen,
  IconCheckCircle,
  IconGraduation,
  IconHeadphones,
  IconLightbulb,
  IconPen,
  IconRotate,
  IconTarget,
  IconVolume,
} from "@/components/AppIcons";
import { LANGUAGE_CONFIG } from "@/lib/languages";
import {
  getLessonProgressServerSnapshot,
  getLessonProgressSnapshot,
  markChapterCompleted,
  markChapterOpened,
  parseLessonProgress,
  readLessonProgress,
  subscribeLessonProgress,
  updateLessonProgress,
} from "@/lib/lessonProgress";
import { buildLessonKnowledgeChecks, checkAnswer } from "@/lib/practice";
import { ChapterLesson } from "@/lib/schemas";
import { speakLanguageText, stopSpeech } from "@/lib/speech";

interface LessonReaderProps {
  lesson: ChapterLesson;
  onGoToPractice: () => void;
  onBackToHome?: () => void;
}

const STEPS = [
  { id: "understand", label: "Understand", short: "Concept" },
  { id: "vocabulary", label: "Vocabulary", short: "Words" },
  { id: "grammar", label: "Grammar", short: "Grammar" },
  { id: "listen", label: "Listen", short: "Listen" },
  { id: "practise", label: "Practise", short: "Practise" },
  { id: "check", label: "Check", short: "Check" },
];

interface QuickAnswerState {
  selected?: number;
  checked?: boolean;
  correct?: boolean;
}

export function LessonReader({
  lesson,
  onGoToPractice,
  onBackToHome,
}: LessonReaderProps) {
  const langConfig = LANGUAGE_CONFIG[lesson.subjectLanguage || "french"];
  const [step, setStep] = useState(0);
  const [ready, setReady] = useState(false);
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);
  const [speechNotice, setSpeechNotice] = useState<string | null>(null);
  const [expandedLine, setExpandedLine] = useState<number | null>(0);
  const [grammarIndex, setGrammarIndex] = useState(0);
  const [quickAnswers, setQuickAnswers] = useState<
    Record<string, QuickAnswerState>
  >({});
  const [justCompleted, setJustCompleted] = useState(false);

  const rawProgress = useSyncExternalStore(
    subscribeLessonProgress,
    getLessonProgressSnapshot,
    getLessonProgressServerSnapshot
  );
  const progressMap = useMemo(
    () => parseLessonProgress(rawProgress),
    [rawProgress]
  );
  const chapterProgress = progressMap[lesson.id];
  const isCompleted = Boolean(chapterProgress?.completed);

  const vocabulary = useMemo(() => {
    const seen = new Set<string>();
    const items: Array<{ word: string; meaning: string }> = [];
    for (const line of lesson.lines) {
      for (const item of line.wordBreakdown) {
        const key = item.word.trim().toLowerCase();
        if (!key || seen.has(key)) continue;
        if (!item.word.trim() || !item.meaning.trim()) continue;
        seen.add(key);
        items.push({ word: item.word, meaning: item.meaning });
      }
    }
    return items;
  }, [lesson.lines]);

  const quickChecks = useMemo(
    () => buildLessonKnowledgeChecks(lesson),
    [lesson]
  );

  const grammarTopics = lesson.grammarTopics;
  const safeGrammarIndex = Math.min(
    grammarIndex,
    Math.max(0, grammarTopics.length - 1)
  );
  const activeGrammar = grammarTopics[safeGrammarIndex];

  // Restore the student's place when the lesson opens.
  useEffect(() => {
    markChapterOpened(lesson.id);
    const timer = window.setTimeout(() => {
      const stored = readLessonProgress()[lesson.id];
      const nextStep = stored?.completed
        ? 5
        : Math.min(5, Math.max(0, stored?.currentStep ?? 0));
      setStep(nextStep);
      setGrammarIndex(0);
      setExpandedLine(0);
      setQuickAnswers({});
      setJustCompleted(false);
      setSpeechNotice(null);
      setReady(true);
    }, 0);
    return () => {
      window.clearTimeout(timer);
      stopSpeech();
    };
  }, [lesson.id]);

  // Save the step only after the stored step was restored.
  useEffect(() => {
    if (!ready) return;
    updateLessonProgress(lesson.id, { currentStep: step });
  }, [lesson.id, ready, step]);

  const goToStep = (next: number) => {
    stopSpeech();
    setSpeakingKey(null);
    setStep(Math.min(5, Math.max(0, next)));
  };

  const handleSpeak = (text: string, key: string, speed: 1 | 0.72) => {
    if (speakingKey === key) {
      stopSpeech();
      setSpeakingKey(null);
      return;
    }
    stopSpeech();
    setSpeakingKey(key);
    setSpeechNotice(null);
    const ok = speakLanguageText(text, langConfig.ttsLang, speed, () =>
      setSpeakingKey((current) => (current === key ? null : current))
    );
    if (!ok) {
      setSpeakingKey(null);
      setSpeechNotice(
        "Audio is not available in this browser. Try Chrome or Edge on a phone or computer."
      );
    }
  };

  const handleComplete = () => {
    markChapterCompleted(lesson.id);
    setJustCompleted(true);
  };

  const quickChecksChecked = quickChecks.filter(
    (question) => quickAnswers[question.id]?.checked
  );
  const quickScore = quickChecksChecked.filter(
    (question) => quickAnswers[question.id]?.correct
  ).length;

  const stepIcons = [
    <IconBookOpen key="s1" className="h-4 w-4" />,
    <IconVolume key="s2" className="h-4 w-4" />,
    <IconLightbulb key="s3" className="h-4 w-4" />,
    <IconHeadphones key="s4" className="h-4 w-4" />,
    <IconPen key="s5" className="h-4 w-4" />,
    <IconTarget key="s6" className="h-4 w-4" />,
  ];

  const nextLabel =
    step === 4
      ? "Check understanding"
      : step === 0
      ? "Learn vocabulary"
      : "Next";

  return (
    <div className="space-y-5 pb-10">
      {/* Lesson header */}
      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-indigo-100/50">
        <div className="bg-gradient-to-r from-indigo-50 via-violet-50 to-white px-5 py-5 sm:px-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-3 py-1 text-xs font-bold text-white">
                <IconGraduation className="h-3.5 w-3.5" />
                CBSE Class {lesson.gradeLevel} · {langConfig.label}
              </span>
              <span className="rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-indigo-700 shadow-sm">
                {lesson.explanationLanguage === "hinglish"
                  ? "Hinglish explanations"
                  : "English explanations"}
              </span>
              {lesson.isDemo && (
                <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800">
                  Sample chapter
                </span>
              )}
              {isCompleted && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-800">
                  <IconCheckCircle className="h-3.5 w-3.5" /> Completed
                </span>
              )}
            </div>
            {onBackToHome && (
              <button
                type="button"
                onClick={onBackToHome}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
              >
                <IconArrowLeft className="h-3.5 w-3.5" />
                Home
              </button>
            )}
          </div>

          <h1 className="mt-3 text-2xl leading-tight font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            {lesson.chapterTitle}
          </h1>

          {/* Step progress */}
          <div className="mt-4">
            <div className="flex items-center justify-between text-xs font-bold text-slate-600">
              <span>
                Step {step + 1} of {STEPS.length} · {STEPS[step].label}
              </span>
              <span>{isCompleted ? "Lesson completed" : `${Math.round(((step + 1) / STEPS.length) * 100)}%`}</span>
            </div>
            <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-white shadow-inner">
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all duration-300"
                style={{
                  width: `${
                    isCompleted ? 100 : ((step + 1) / STEPS.length) * 100
                  }%`,
                }}
              />
            </div>
          </div>
        </div>

        {/* Stepper */}
        <nav
          aria-label="Lesson steps"
          className="flex gap-1.5 overflow-x-auto border-t border-slate-100 bg-white px-4 py-3 sm:justify-between sm:px-6"
        >
          {STEPS.map((item, idx) => {
            const isActive = idx === step;
            const isDone = isCompleted || idx < step;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => goToStep(idx)}
                aria-current={isActive ? "step" : undefined}
                className={`flex shrink-0 items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-bold transition sm:flex-1 sm:justify-center ${
                  isActive
                    ? "bg-indigo-600 text-white shadow-sm shadow-indigo-200"
                    : isDone
                    ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                    : "bg-slate-50 text-slate-500 hover:bg-slate-100"
                }`}
              >
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-extrabold ${
                    isActive
                      ? "bg-white/20"
                      : isDone
                      ? "bg-emerald-100"
                      : "bg-white"
                  }`}
                >
                  {isDone ? "✓" : idx + 1}
                </span>
                {item.label}
              </button>
            );
          })}
        </nav>
      </section>

      {speechNotice && (
        <p className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
          {speechNotice}
        </p>
      )}

      {/* Step content */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        {/* 1. Understand */}
        {step === 0 && (
          <div>
            <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-indigo-600 uppercase">
              <IconBookOpen className="h-4 w-4" /> Step 1 · Understand the concept
            </div>
            <h2 className="mt-2 text-xl font-extrabold text-slate-900 sm:text-2xl">
              Let&apos;s understand this chapter
            </h2>
            <div className="mt-4 rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4 sm:p-5">
              <p className="text-xs font-bold tracking-wide text-indigo-700 uppercase">
                In simple words
              </p>
              <p className="mt-2 text-sm leading-relaxed text-slate-800 sm:text-base">
                {lesson.summary30Sec}
              </p>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: "Chapter lines", value: lesson.lines.length },
                { label: "Vocabulary words", value: vocabulary.length },
                { label: "Grammar topics", value: grammarTopics.length },
                { label: "Culture notes", value: lesson.cultureNotes.length },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5"
                >
                  <p className="text-2xl font-extrabold text-slate-900">
                    {item.value}
                  </p>
                  <p className="mt-0.5 text-[11px] font-semibold text-slate-500">
                    {item.label}
                  </p>
                </div>
              ))}
            </div>

            {grammarTopics.length > 0 && (
              <div className="mt-5">
                <h3 className="text-sm font-extrabold text-slate-900">
                  What you will learn
                </h3>
                <ul className="mt-2.5 space-y-2">
                  {grammarTopics.map((topic, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 rounded-2xl border border-slate-100 bg-white px-3.5 py-2.5 text-sm text-slate-700"
                    >
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-[10px] font-extrabold text-indigo-700">
                        {idx + 1}
                      </span>
                      <span>
                        <strong className="text-slate-900">
                          {topic.topicTitle}
                        </strong>
                        <span className="block text-xs text-slate-500">
                          {topic.simpleExplanation}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* 2. Vocabulary */}
        {step === 1 && (
          <div>
            <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-indigo-600 uppercase">
              <IconVolume className="h-4 w-4" /> Step 2 · Learn vocabulary
            </div>
            <h2 className="mt-2 text-xl font-extrabold text-slate-900 sm:text-2xl">
              Words from your chapter
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Tap the speaker to hear the word. Cover the meaning and test
              yourself.
            </p>

            {vocabulary.length === 0 ? (
              <div className="mt-5 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-600">
                This chapter has no separate vocabulary cards. Continue to
                grammar to see the key words in examples.
              </div>
            ) : (
              <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {vocabulary.map((item, idx) => {
                  const key = `vocab-${idx}`;
                  const slowKey = `vocab-${idx}-slow`;
                  const isSpeaking =
                    speakingKey === key || speakingKey === slowKey;
                  return (
                    <div
                      key={`${item.word}-${idx}`}
                      className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-gradient-to-br from-white to-indigo-50/40 p-4 shadow-sm"
                    >
                      <div>
                        <p className="text-base font-extrabold text-slate-900">
                          {item.word}
                        </p>
                        <p className="mt-1 text-sm text-slate-600">
                          {item.meaning}
                        </p>
                      </div>
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleSpeak(item.word, key, 1)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100"
                        >
                          <IconVolume className="h-3.5 w-3.5" />
                          {speakingKey === key ? "Stop" : "Listen"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSpeak(item.word, slowKey, 0.72)}
                          className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
                          title="Slow pronunciation"
                        >
                          {speakingKey === slowKey ? "Stop" : "Slow"}
                        </button>
                        {isSpeaking && (
                          <span className="text-[10px] font-bold text-indigo-600">
                            Playing…
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* 3. Grammar */}
        {step === 2 && (
          <div>
            <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-indigo-600 uppercase">
              <IconLightbulb className="h-4 w-4" /> Step 3 · Understand grammar
            </div>
            <h2 className="mt-2 text-xl font-extrabold text-slate-900 sm:text-2xl">
              Grammar made simple
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Learn one rule at a time with examples from your chapter.
            </p>

            {!activeGrammar ? (
              <div className="mt-5 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-600">
                This chapter has no grammar box. Continue to listening practice.
              </div>
            ) : (
              <>
                {grammarTopics.length > 1 && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {grammarTopics.map((topic, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setGrammarIndex(idx)}
                        className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
                          idx === safeGrammarIndex
                            ? "border-indigo-600 bg-indigo-600 text-white"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-indigo-50/60"
                        }`}
                      >
                        Grammar {idx + 1}: {topic.topicTitle}
                      </button>
                    ))}
                  </div>
                )}

                <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-base font-extrabold text-slate-900 sm:text-lg">
                      {activeGrammar.topicTitle}
                    </h3>
                    <span className="rounded-full bg-violet-50 px-2.5 py-0.5 text-[11px] font-bold text-violet-700">
                      Grammar {safeGrammarIndex + 1} of {grammarTopics.length}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-slate-700">
                    {activeGrammar.simpleExplanation}
                  </p>

                  <div className="mt-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm leading-relaxed text-emerald-950">
                    <span className="font-extrabold">Exam trick: </span>
                    {activeGrammar.indianSchoolTrick}
                  </div>

                  {activeGrammar.tableRows.length > 0 && (
                    <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-200">
                      <table className="w-full border-collapse text-left text-sm">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50 text-[11px] tracking-wide text-slate-500 uppercase">
                            <th className="px-3 py-2.5">Form / Rule</th>
                            <th className="px-3 py-2.5">
                              {langConfig.label}
                            </th>
                            <th className="px-3 py-2.5">Meaning / Example</th>
                          </tr>
                        </thead>
                        <tbody>
                          {activeGrammar.tableRows.map((row, rIdx) => (
                            <tr
                              key={rIdx}
                              className="border-b border-slate-100 last:border-none"
                            >
                              <td className="px-3 py-2.5 font-medium text-slate-700">
                                {row.label}
                              </td>
                              <td className="px-3 py-2.5 font-bold text-indigo-800">
                                {row.targetForm}
                              </td>
                              <td className="px-3 py-2.5 text-slate-600">
                                {row.englishMeaning}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {activeGrammar.examples.length > 0 && (
                    <div className="mt-4">
                      <h4 className="text-xs font-extrabold tracking-wide text-slate-500 uppercase">
                        Examples from the chapter
                      </h4>
                      <div className="mt-2 space-y-2">
                        {activeGrammar.examples.map((example, exIdx) => {
                          const key = `grammar-${safeGrammarIndex}-${exIdx}`;
                          return (
                            <div
                              key={exIdx}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-slate-50 px-3.5 py-3"
                            >
                              <div className="min-w-0 flex-1">
                                <p className="text-sm font-bold text-slate-900">
                                  {example.targetText}
                                </p>
                                <p className="mt-0.5 text-xs text-slate-600">
                                  {example.translation}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  handleSpeak(example.targetText, key, 1)
                                }
                                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-indigo-200 bg-white px-2.5 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-50"
                              >
                                <IconVolume className="h-3.5 w-3.5" />
                                {speakingKey === key ? "Stop" : "Listen"}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {grammarTopics.length > 1 && (
                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-4">
                      <button
                        type="button"
                        disabled={safeGrammarIndex === 0}
                        onClick={() =>
                          setGrammarIndex(Math.max(0, safeGrammarIndex - 1))
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                      >
                        <IconArrowLeft className="h-3.5 w-3.5" />
                        Previous rule
                      </button>
                      <button
                        type="button"
                        disabled={safeGrammarIndex >= grammarTopics.length - 1}
                        onClick={() =>
                          setGrammarIndex(
                            Math.min(grammarTopics.length - 1, safeGrammarIndex + 1)
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-40"
                      >
                        Next rule
                        <IconArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {/* 4. Listen */}
        {step === 3 && (
          <div>
            <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-indigo-600 uppercase">
              <IconHeadphones className="h-4 w-4" /> Step 4 · Listen &amp; repeat
            </div>
            <h2 className="mt-2 text-xl font-extrabold text-slate-900 sm:text-2xl">
              Listen to your chapter
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Listen at normal speed, then try slow speed. Repeat each line
              aloud.
            </p>

            {lesson.lines.length === 0 ? (
              <div className="mt-5 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-600">
                No dialogue lines were found in this chapter.
              </div>
            ) : (
              <div className="mt-5 space-y-3">
                {lesson.lines.map((line, idx) => {
                  const key = `line-${idx}`;
                  const slowKey = `line-${idx}-slow`;
                  const isOpen = expandedLine === idx;
                  return (
                    <div
                      key={idx}
                      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          {line.speaker && (
                            <span className="mb-1 inline-block rounded-lg bg-violet-50 px-2 py-0.5 text-[11px] font-bold text-violet-700">
                              {line.speaker}
                            </span>
                          )}
                          <p className="text-base font-bold leading-snug text-slate-900">
                            {line.targetText}
                          </p>
                          <p className="mt-1.5 text-sm text-indigo-900/90">
                            {line.translation}
                          </p>
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleSpeak(line.targetText, key, 1)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
                          >
                            <IconVolume className="h-3.5 w-3.5" />
                            {speakingKey === key ? "Stop" : "Listen 1x"}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleSpeak(line.targetText, slowKey, 0.72)
                            }
                            className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                            title="Slow pronunciation for learners"
                          >
                            {speakingKey === slowKey ? "Stop" : "0.72x Slow"}
                          </button>
                        </div>
                      </div>

                      {(line.wordBreakdown.length > 0 ||
                        line.pronunciationTip) && (
                        <div className="mt-3 border-t border-slate-100 pt-2.5">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedLine(isOpen ? null : idx)
                            }
                            className="text-xs font-bold text-slate-600 hover:text-indigo-700"
                          >
                            {isOpen
                              ? "Hide word meanings & pronunciation tip ▲"
                              : "Show word meanings & pronunciation tip ▼"}
                          </button>

                          {isOpen && (
                            <div className="mt-2.5 space-y-2.5">
                              {line.wordBreakdown.length > 0 && (
                                <div className="flex flex-wrap gap-2">
                                  {line.wordBreakdown.map((wb, wIdx) => (
                                    <span
                                      key={wIdx}
                                      className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700"
                                    >
                                      <strong className="text-slate-900">
                                        {wb.word}
                                      </strong>{" "}
                                      = {wb.meaning}
                                    </span>
                                  ))}
                                </div>
                              )}
                              {line.pronunciationTip && (
                                <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900">
                                  <strong>Pronunciation tip:</strong>{" "}
                                  {line.pronunciationTip}
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* 5. Practise */}
        {step === 4 && (
          <div>
            <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-indigo-600 uppercase">
              <IconPen className="h-4 w-4" /> Step 5 · Practise
            </div>
            <h2 className="mt-2 text-xl font-extrabold text-slate-900 sm:text-2xl">
              Quick check from your chapter
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Answer these short questions. You will see the right answer and
              why it is correct.
            </p>

            {quickChecks.length === 0 ? (
              <div className="mt-5 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-600">
                This chapter has no quick-check questions yet. Open full
                practice to try the exam questions.
              </div>
            ) : (
              <div className="mt-5 space-y-4">
                {quickChecks.map((question, qIdx) => {
                  const answer = quickAnswers[question.id] || {};
                  const options = (question.options || []).slice(0, 4);
                  return (
                    <div
                      key={question.id}
                      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                    >
                      <p className="text-[11px] font-extrabold tracking-wide text-indigo-500 uppercase">
                        Question {qIdx + 1} of {quickChecks.length}
                      </p>
                      <p className="mt-1 text-sm font-bold text-slate-900 sm:text-base">
                        {question.prompt}
                      </p>
                      <div className="mt-3 grid gap-2 sm:grid-cols-2">
                        {options.map((option, optIdx) => {
                          const isSelected = answer.selected === optIdx;
                          const isCorrectOption =
                            optIdx === question.correctOptionIndex;
                          let optionClass =
                            "border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/40";
                          if (answer.checked) {
                            if (isCorrectOption) {
                              optionClass =
                                "border-emerald-400 bg-emerald-50 text-emerald-900";
                            } else if (isSelected) {
                              optionClass =
                                "border-rose-300 bg-rose-50 text-rose-800";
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
                              disabled={Boolean(answer.checked)}
                              onClick={() =>
                                setQuickAnswers((prev) => ({
                                  ...prev,
                                  [question.id]: {
                                    selected: optIdx,
                                    checked: false,
                                  },
                                }))
                              }
                              className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-sm font-semibold transition disabled:cursor-default ${optionClass}`}
                            >
                              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/70 text-[10px] font-extrabold">
                                {String.fromCharCode(65 + optIdx)}
                              </span>
                              {option}
                              {answer.checked && isCorrectOption && (
                                <span className="ml-auto text-emerald-600">✓</span>
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {!answer.checked ? (
                        <button
                          type="button"
                          disabled={answer.selected === undefined}
                          onClick={() => {
                            if (answer.selected === undefined) return;
                            const result = checkAnswer(question, {
                              optionIndex: answer.selected,
                            });
                            setQuickAnswers((prev) => ({
                              ...prev,
                              [question.id]: {
                                selected: answer.selected,
                                checked: true,
                                correct: result.correct,
                              },
                            }));
                          }}
                          className="mt-3 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                        >
                          Check answer
                        </button>
                      ) : (
                        <div
                          className={`mt-3 rounded-xl border px-3.5 py-3 text-xs ${
                            answer.correct
                              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                              : "border-rose-200 bg-rose-50 text-rose-900"
                          }`}
                        >
                          <p className="font-extrabold">
                            {answer.correct
                              ? "Correct! Well done."
                              : "Not quite. Let's fix it."}
                          </p>
                          <p className="mt-1">
                            <strong>Correct answer:</strong>{" "}
                            {question.correctOptionIndex !== undefined
                              ? question.options?.[question.correctOptionIndex]
                              : question.modelAnswer}
                          </p>
                          <p className="mt-1 text-slate-700">
                            {question.explanation}
                          </p>
                          <button
                            type="button"
                            onClick={() =>
                              setQuickAnswers((prev) => ({
                                ...prev,
                                [question.id]: {},
                              }))
                            }
                            className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
                          >
                            <IconRotate className="h-3.5 w-3.5" />
                            Try again
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}

                {quickChecksChecked.length === quickChecks.length && (
                  <div className="rounded-2xl border border-indigo-100 bg-indigo-50/70 px-4 py-3 text-sm font-bold text-indigo-900">
                    Quick check: {quickScore} / {quickChecks.length} correct
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={onGoToPractice}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-indigo-200 bg-indigo-50/60 px-4 py-3.5 text-sm font-extrabold text-indigo-700 transition hover:bg-indigo-100 sm:w-auto"
            >
              Open full practice mode
              <IconArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* 6. Check understanding */}
        {step === 5 && (
          <div>
            <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-indigo-600 uppercase">
              <IconTarget className="h-4 w-4" /> Step 6 · Check understanding
            </div>
            <h2 className="mt-2 text-xl font-extrabold text-slate-900 sm:text-2xl">
              Are you ready for this chapter?
            </h2>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
                <p className="text-xs font-bold tracking-wide text-slate-500 uppercase">
                  Chapter
                </p>
                <p className="mt-1 text-sm font-bold text-slate-900">
                  {lesson.chapterTitle}
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  {vocabulary.length} vocabulary words ·{" "}
                  {grammarTopics.length} grammar topics · {lesson.lines.length}{" "}
                  lines
                </p>
              </div>
              <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
                <p className="text-xs font-bold tracking-wide text-slate-500 uppercase">
                  Quick check score
                </p>
                <p className="mt-1 text-sm font-bold text-slate-900">
                  {quickChecksChecked.length > 0
                    ? `${quickScore} / ${quickChecks.length} correct`
                    : "Not attempted yet"}
                </p>
                {chapterProgress?.quizBest && (
                  <p className="mt-1 text-xs text-slate-600">
                    Best practice score: {chapterProgress.quizBest.score} /{" "}
                    {chapterProgress.quizBest.maxScore}
                  </p>
                )}
              </div>
            </div>

            {isCompleted ? (
              <div className="mt-5 rounded-3xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-white p-5 text-center sm:p-7">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500 text-white shadow-lg shadow-emerald-200">
                  <IconCheckCircle className="h-8 w-8" />
                </div>
                <h3 className="mt-3 text-xl font-extrabold text-slate-900">
                  {justCompleted ? "Lesson completed! 🎉" : "You completed this lesson"}
                </h3>
                <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">
                  Great work! You finished the guided lesson for{" "}
                  <strong>{lesson.chapterTitle}</strong>. Your progress is
                  saved on this device.
                </p>
                <div className="mt-5 flex flex-col justify-center gap-2 sm:flex-row">
                  <button
                    type="button"
                    onClick={onGoToPractice}
                    className="inline-flex items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-5 py-3 text-sm font-extrabold text-white shadow-sm hover:bg-indigo-700"
                  >
                    Practise this chapter
                    <IconArrowRight className="h-4 w-4" />
                  </button>
                  {onBackToHome && (
                    <button
                      type="button"
                      onClick={onBackToHome}
                      className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-extrabold text-slate-700 hover:bg-slate-50"
                    >
                      Back to home
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="mt-5 rounded-3xl border border-indigo-100 bg-indigo-50/50 p-5">
                <p className="text-sm text-slate-700">
                  Mark this lesson complete when you can explain the main idea
                  and use the new words. You can always come back and review
                  it.
                </p>
                <button
                  type="button"
                  onClick={handleComplete}
                  className="mt-3 inline-flex items-center gap-2 rounded-2xl bg-emerald-600 px-5 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-emerald-700"
                >
                  <IconCheckCircle className="h-5 w-5" />
                  Mark lesson complete
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Step navigation */}
      <div className="flex items-center justify-between gap-3 rounded-3xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
        <button
          type="button"
          disabled={step === 0}
          onClick={() => goToStep(step - 1)}
          className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <IconArrowLeft className="h-4 w-4" />
          Previous
        </button>
        <span className="hidden text-xs font-semibold text-slate-500 sm:block">
          {stepIcons[step]} {STEPS[step].label} · {step + 1} / {STEPS.length}
        </span>
        {step < STEPS.length - 1 ? (
          <button
            type="button"
            onClick={() => goToStep(step + 1)}
            className="inline-flex items-center gap-1.5 rounded-2xl bg-indigo-600 px-5 py-2.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-indigo-700"
          >
            {nextLabel}
            <IconArrowRight className="h-4 w-4" />
          </button>
        ) : (
          <span className="text-xs font-bold text-slate-500">
            {isCompleted ? "Completed ✓" : "Finish the lesson above"}
          </span>
        )}
      </div>
    </div>
  );
}
