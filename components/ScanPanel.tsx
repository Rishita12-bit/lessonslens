"use client";

import React, { useRef, useState } from "react";
import {
  IconBookOpen,
  IconCamera,
  IconCheckCircle,
  IconLightbulb,
  IconSparkles,
  IconUpload,
  IconX,
} from "@/components/AppIcons";
import { LANGUAGE_CONFIG } from "@/lib/languages";
import type { CompressedImageResult } from "@/lib/imageCompression";
import type {
  ExplanationLanguage,
  GradeLevel,
  SubjectLanguage,
} from "@/lib/schemas";
import type { LearningPrefs } from "@/components/LandingHome";

interface ScanPanelProps {
  prefs: LearningPrefs;
  onPrefsChange: (patch: Partial<LearningPrefs>) => void;
  selectedImages: CompressedImageResult[];
  isProcessing: boolean;
  isAnalyzing: boolean;
  errorMsg: string | null;
  modeBanner: string | null;
  onAddFiles: (files: File[]) => void;
  onReplaceImage: (index: number, file: File) => void;
  onRemoveImage: (index: number) => void;
  onClearImages: () => void;
  onAnalyze: (useDemo: boolean) => void;
}

const MAX_PAGES = 5;

function FieldPill({
  active,
  disabled,
  onClick,
  children,
}: {
  active: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={`rounded-xl border px-3 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 ${
        active
          ? "border-indigo-600 bg-indigo-600 text-white shadow-sm shadow-indigo-200"
          : "border-slate-200 bg-white text-slate-700 hover:border-indigo-200 hover:bg-indigo-50/60"
      }`}
    >
      {children}
    </button>
  );
}

export function ScanPanel({
  prefs,
  onPrefsChange,
  selectedImages,
  isProcessing,
  isAnalyzing,
  errorMsg,
  modeBanner,
  onAddFiles,
  onReplaceImage,
  onRemoveImage,
  onClearImages,
  onAnalyze,
}: ScanPanelProps) {
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const [replaceIndex, setReplaceIndex] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [replaceError, setReplaceError] = useState<string | null>(null);

  const langConfig = LANGUAGE_CONFIG[prefs.subjectLanguage];
  const busy = isAnalyzing || isProcessing;
  const canAddMore = selectedImages.length < MAX_PAGES;

  const openReplace = (index: number) => {
    setReplaceIndex(index);
    setReplaceError(null);
    requestAnimationFrame(() => replaceInputRef.current?.click());
  };

  const handleReplaceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || replaceIndex === null) return;
    if (!file.type.startsWith("image/")) {
      setReplaceError("Please choose an image file (JPG, PNG or HEIC).");
      return;
    }
    onReplaceImage(replaceIndex, file);
    setReplaceIndex(null);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (busy) return;
    const files = Array.from(e.dataTransfer.files || []).filter((file) =>
      file.type.startsWith("image/")
    );
    if (files.length > 0) onAddFiles(files);
  };

  return (
    <div className="space-y-5">
      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-indigo-100/50">
        <div className="bg-gradient-to-r from-indigo-50 via-violet-50 to-white px-5 py-5 sm:px-7">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-3 py-1 text-xs font-bold text-white">
              <IconCamera className="h-3.5 w-3.5" />
              Step 1 · Scan
            </span>
            <span className="text-xs font-semibold text-slate-500">
              Reads your real textbook pages with Gemini
            </span>
          </div>
          <h2 className="mt-2.5 text-2xl font-extrabold tracking-tight text-slate-900">
            Scan your {langConfig.label} textbook
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">
            Add 1–{MAX_PAGES} clear photos of the chapter you want to learn.
            LessonLens reads the page and builds your personal lesson.
          </p>
        </div>

        <div className="space-y-6 px-5 py-5 sm:px-7 sm:py-6">
          {/* Lesson settings */}
          <div className="grid gap-4 rounded-2xl border border-slate-100 bg-slate-50/70 p-4 sm:grid-cols-3">
            <div>
              <p className="text-xs font-bold tracking-wide text-slate-500 uppercase">
                Language
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {(["french", "german"] as SubjectLanguage[]).map((lang) => (
                  <FieldPill
                    key={lang}
                    active={prefs.subjectLanguage === lang}
                    disabled={busy}
                    onClick={() => onPrefsChange({ subjectLanguage: lang })}
                  >
                    {LANGUAGE_CONFIG[lang].label}
                  </FieldPill>
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs font-bold tracking-wide text-slate-500 uppercase">
                Class
              </p>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {([6, 7, 8] as GradeLevel[]).map((grade) => (
                  <FieldPill
                    key={grade}
                    active={prefs.gradeLevel === grade}
                    disabled={busy}
                    onClick={() => onPrefsChange({ gradeLevel: grade })}
                  >
                    {grade}
                  </FieldPill>
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs font-bold tracking-wide text-slate-500 uppercase">
                Explain in
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {(
                  [
                    ["english", "English"],
                    ["hinglish", "Hinglish"],
                  ] as Array<[ExplanationLanguage, string]>
                ).map(([value, label]) => (
                  <FieldPill
                    key={value}
                    active={prefs.explanationLanguage === value}
                    disabled={busy}
                    onClick={() => onPrefsChange({ explanationLanguage: value })}
                  >
                    {label}
                  </FieldPill>
                ))}
              </div>
            </div>
          </div>

          {/* Capture / upload actions */}
          <div>
            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                disabled={busy || !canAddMore}
                onClick={() => cameraInputRef.current?.click()}
                className="group flex items-center justify-center gap-3 rounded-2xl bg-indigo-600 px-4 py-4 text-left text-white shadow-lg shadow-indigo-200 transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50 sm:justify-start"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15">
                  <IconCamera className="h-5 w-5" />
                </span>
                <span>
                  <span className="block text-sm font-extrabold">
                    Take a photo
                  </span>
                  <span className="block text-xs text-indigo-100">
                    Opens your camera on phones
                  </span>
                </span>
              </button>

              <button
                type="button"
                disabled={busy || !canAddMore}
                onClick={() => uploadInputRef.current?.click()}
                className="flex items-center justify-center gap-3 rounded-2xl border border-indigo-200 bg-white px-4 py-4 text-left text-slate-800 shadow-sm transition hover:bg-indigo-50/60 disabled:cursor-not-allowed disabled:opacity-50 sm:justify-start"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  <IconUpload className="h-5 w-5" />
                </span>
                <span>
                  <span className="block text-sm font-extrabold">
                    Upload pages
                  </span>
                  <span className="block text-xs text-slate-500">
                    Choose up to {MAX_PAGES - selectedImages.length} more image
                    {MAX_PAGES - selectedImages.length === 1 ? "" : "s"}
                  </span>
                </span>
              </button>
            </div>

            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => {
                const files = Array.from(e.target.files || []);
                e.target.value = "";
                if (files.length > 0) onAddFiles(files);
              }}
            />
            <input
              ref={uploadInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                const files = Array.from(e.target.files || []);
                e.target.value = "";
                if (files.length > 0) onAddFiles(files);
              }}
            />
            <input
              ref={replaceInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleReplaceChange}
            />

            <div
              onDragOver={(e) => {
                e.preventDefault();
                if (!busy) setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`mt-3 rounded-2xl border-2 border-dashed px-4 py-3 text-center text-xs font-medium transition ${
                isDragging
                  ? "border-indigo-400 bg-indigo-50 text-indigo-700"
                  : "border-slate-200 bg-slate-50/60 text-slate-500"
              }`}
            >
              {isDragging
                ? "Drop the page images here"
                : `Drag and drop page images here, or use the buttons above. (${selectedImages.length}/${MAX_PAGES} pages added)`}
            </div>
          </div>

          {/* Image previews */}
          {selectedImages.length > 0 && (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold text-slate-900">
                  Added pages ({selectedImages.length}/{MAX_PAGES})
                </h3>
                <button
                  type="button"
                  disabled={busy}
                  onClick={onClearImages}
                  className="text-xs font-bold text-slate-500 hover:text-rose-600 disabled:opacity-50"
                >
                  Remove all
                </button>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {selectedImages.map((img, idx) => (
                  <div
                    key={img.id}
                    className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
                  >
                    <div className="relative">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={img.previewUrl}
                        alt={`Textbook page ${idx + 1} preview`}
                        className="h-32 w-full object-cover sm:h-36"
                      />
                      <span className="absolute top-2 left-2 rounded-lg bg-slate-900/80 px-2 py-0.5 text-[10px] font-bold text-white">
                        Page {idx + 1}
                      </span>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onRemoveImage(idx)}
                        aria-label={`Remove page ${idx + 1}`}
                        className="absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-full bg-white/95 text-slate-700 shadow-sm transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                      >
                        <IconX className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="flex items-center justify-between gap-1 px-2.5 py-2">
                      <span className="text-[10px] font-medium text-slate-500">
                        {img.compressedKb} KB
                      </span>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => openReplace(idx)}
                        className="rounded-lg border border-slate-200 px-2 py-0.5 text-[10px] font-bold text-indigo-700 hover:bg-indigo-50 disabled:opacity-50"
                      >
                        Replace
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              {replaceError && (
                <p className="mt-2 text-xs font-medium text-rose-700" role="alert">
                  {replaceError}
                </p>
              )}
            </div>
          )}

          {isProcessing && (
            <div className="flex items-center gap-2 rounded-2xl border border-indigo-100 bg-indigo-50/60 px-4 py-3 text-xs font-semibold text-indigo-800">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-indigo-300 border-t-indigo-600" />
              Preparing your pages…
            </div>
          )}

          {/* Help */}
          <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
            <div className="flex items-center gap-2 text-sm font-extrabold text-slate-800">
              <IconLightbulb className="h-4 w-4 text-amber-500" />
              For the best lesson
            </div>
            <ul className="mt-2 grid gap-1.5 text-xs text-slate-600 sm:grid-cols-3">
              <li className="flex gap-1.5">
                <span className="text-indigo-500">•</span> Keep the page flat in
                bright light.
              </li>
              <li className="flex gap-1.5">
                <span className="text-indigo-500">•</span> Include the dialogue,
                grammar box and culture box.
              </li>
              <li className="flex gap-1.5">
                <span className="text-indigo-500">•</span> Add all pages of the
                chapter (up to {MAX_PAGES}).
              </li>
            </ul>
            <p className="mt-2 text-[11px] text-slate-500">
              Works with <em>{langConfig.sampleBooksHint}</em>. Pages are used
              only to build your lesson.
            </p>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
            >
              <div className="flex items-start gap-2">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-rose-100 text-xs font-extrabold">
                  !
                </span>
                <span>{errorMsg}</span>
              </div>
              {selectedImages.length > 0 && !busy && (
                <div className="mt-2 flex flex-wrap items-center gap-2 pl-7">
                  <span className="text-xs text-rose-700">
                    Your pages are still here.
                  </span>
                  <button
                    type="button"
                    onClick={() => onAnalyze(false)}
                    className="rounded-lg bg-rose-700 px-2.5 py-1 text-xs font-bold text-white hover:bg-rose-800"
                  >
                    Try again
                  </button>
                </div>
              )}
            </div>
          )}

          {modeBanner && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
              {modeBanner}
            </div>
          )}

          {/* Analyzing loading state */}
          {isAnalyzing && (
            <div className="rounded-3xl border border-indigo-100 bg-gradient-to-br from-indigo-50 to-violet-50 p-5">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-md shadow-indigo-200">
                  <IconSparkles className="h-5 w-5 animate-pulse" />
                </span>
                <div>
                  <p className="text-sm font-extrabold text-slate-900">
                    Building your {langConfig.label} lesson…
                  </p>
                  <p className="text-xs text-slate-600">
                    This can take 15–60 seconds. Please keep this page open.
                  </p>
                </div>
              </div>
              <div className="mt-4 space-y-2">
                {[
                  "Reading your textbook pages",
                  "Finding vocabulary and grammar",
                  "Writing simple explanations and practice",
                ].map((label, idx) => (
                  <div
                    key={label}
                    className="flex items-center gap-2 rounded-xl bg-white/80 px-3 py-2 text-xs font-semibold text-slate-700"
                  >
                    {idx === 0 ? (
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-indigo-200 border-t-indigo-600" />
                    ) : (
                      <IconCheckCircle className="h-4 w-4 text-indigo-300" />
                    )}
                    {label}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <button
              type="button"
              disabled={busy || selectedImages.length === 0}
              onClick={() => onAnalyze(false)}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-5 py-4 text-sm font-extrabold text-white shadow-lg shadow-indigo-200 transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
            >
              {isAnalyzing ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  Reading &amp; building lesson…
                </>
              ) : (
                <>
                  <IconBookOpen className="h-5 w-5" />
                  Build my lesson
                </>
              )}
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => onAnalyze(true)}
              className="rounded-2xl border border-slate-200 bg-white px-4 py-4 text-xs font-bold text-slate-700 transition hover:border-indigo-200 hover:bg-indigo-50/50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {langConfig.sampleButtonLabel}
            </button>
          </div>
          {selectedImages.length === 0 && !isAnalyzing && (
            <p className="text-center text-xs text-slate-500 sm:text-left">
              Add at least one page photo to start. Or try the free sample
              chapter.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
