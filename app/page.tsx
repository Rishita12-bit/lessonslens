"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import React, {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { AuthBar } from "@/components/AuthBar";
import {
  IconArrowLeft,
  IconCamera,
  IconChart,
  IconGraduation,
  IconPen,
  IconSparkles,
} from "@/components/AppIcons";
import { LandingHome, type LearningPrefs } from "@/components/LandingHome";
import { LessonReader } from "@/components/LessonReader";
import { PracticeMode } from "@/components/PracticeMode";
import { ScanPanel } from "@/components/ScanPanel";
import { APP_CONFIG } from "@/lib/appConfig";
import {
  CompressedImageResult,
  compressImageFile,
  releaseImagePreview,
} from "@/lib/imageCompression";
import { LANGUAGE_CONFIG } from "@/lib/languages";
import {
  clearChapterProgress,
  getLessonProgressServerSnapshot,
  getLessonProgressSnapshot,
  markChapterOpened,
  parseLessonProgress,
  subscribeLessonProgress,
  updateLessonProgress,
} from "@/lib/lessonProgress";
import {
  getLocalAttemptsServerSnapshot,
  getLocalAttemptsSnapshot,
  subscribeLocalAttempts,
} from "@/lib/progressLocal";
import type { PracticeAttemptRecord } from "@/lib/progressUtils";
import type { ChapterLesson } from "@/lib/schemas";
import type { QuotaStatus } from "@/lib/usageLimits";

type ActiveTab = "home" | "scan" | "lesson" | "practice";

const STORAGE_KEY = "cbse_lang_saved_chapters_v2";
const STORAGE_EVENT = "cbse_lang_storage_updated";
const PREFS_STORAGE_KEY = "lessonlens_prefs_v1";
const PREFS_EVENT = "lessonlens_prefs_updated";
const MAX_PAGES = 5;

const DEFAULT_PREFS: LearningPrefs = {
  subjectLanguage: "french",
  gradeLevel: 7,
  explanationLanguage: "hinglish",
};

function subscribeChapters(onStoreChange: () => void) {
  if (typeof window === "undefined") return () => {};
  const handler = () => onStoreChange();
  window.addEventListener("storage", handler);
  window.addEventListener(STORAGE_EVENT, handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener(STORAGE_EVENT, handler);
  };
}

function getChaptersSnapshot(): string {
  if (typeof window === "undefined") return "[]";
  try {
    return localStorage.getItem(STORAGE_KEY) || "[]";
  } catch {
    return "[]";
  }
}

function getChaptersServerSnapshot(): string {
  return "[]";
}

function writeChaptersToStorage(chapters: ChapterLesson[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(chapters));
    window.dispatchEvent(new Event(STORAGE_EVENT));
  } catch {
    // Ignore storage quota errors
  }
}

function parseLocalChapters(raw: string): ChapterLesson[] {
  try {
    const parsed = JSON.parse(raw) as ChapterLesson[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function parseLocalAttempts(raw: string): PracticeAttemptRecord[] {
  try {
    const parsed = JSON.parse(raw) as PracticeAttemptRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function parsePrefs(raw: string | null): LearningPrefs {
  try {
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<LearningPrefs>;
    return {
      subjectLanguage:
        parsed.subjectLanguage === "german" ? "german" : "french",
      gradeLevel:
        parsed.gradeLevel === 6 || parsed.gradeLevel === 8
          ? parsed.gradeLevel
          : 7,
      explanationLanguage:
        parsed.explanationLanguage === "english" ? "english" : "hinglish",
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

function subscribePrefs(onStoreChange: () => void) {
  if (typeof window === "undefined") return () => {};
  const handler = () => onStoreChange();
  window.addEventListener("storage", handler);
  window.addEventListener(PREFS_EVENT, handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener(PREFS_EVENT, handler);
  };
}

function getPrefsSnapshot(): string {
  if (typeof window === "undefined") return JSON.stringify(DEFAULT_PREFS);
  try {
    return localStorage.getItem(PREFS_STORAGE_KEY) || JSON.stringify(DEFAULT_PREFS);
  } catch {
    return JSON.stringify(DEFAULT_PREFS);
  }
}

function getPrefsServerSnapshot(): string {
  return JSON.stringify(DEFAULT_PREFS);
}

export default function HomePage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<ActiveTab>("home");
  const [selectedImages, setSelectedImages] = useState<CompressedImageResult[]>(
    []
  );
  const [isProcessingImages, setIsProcessingImages] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [modeBanner, setModeBanner] = useState<string | null>(null);
  const [selectedChapterId, setSelectedChapterId] = useState<string | null>(
    null
  );

  // Cloud Auth + Quota + Cloud Chapters State (when Supabase env vars are configured)
  const [cloudEnabled, setCloudEnabled] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [quota, setQuota] = useState<QuotaStatus | null>(null);
  const [cloudChapters, setCloudChapters] = useState<ChapterLesson[]>([]);

  const openedFromQuery = useRef(false);
  const isProcessingRef = useRef(false);
  const isAnalyzingRef = useRef(false);
  const selectedImagesRef = useRef<CompressedImageResult[]>([]);

  useEffect(() => {
    selectedImagesRef.current = selectedImages;
  }, [selectedImages]);

  // Release preview object URLs when the page unmounts.
  useEffect(() => {
    return () => {
      for (const image of selectedImagesRef.current) {
        releaseImagePreview(image);
      }
    };
  }, []);

  const authErrorParam = useSyncExternalStore(
    () => () => {},
    () => {
      try {
        return new URLSearchParams(window.location.search).get("authError");
      } catch {
        return null;
      }
    },
    () => null
  );
  const [dismissedAuthError, setDismissedAuthError] = useState<string | null>(
    null
  );
  const authErrorMsg =
    authErrorParam && authErrorParam !== dismissedAuthError
      ? authErrorParam
      : null;

  const rawPrefs = useSyncExternalStore(
    subscribePrefs,
    getPrefsSnapshot,
    getPrefsServerSnapshot
  );
  const prefs = useMemo(() => parsePrefs(rawPrefs), [rawPrefs]);
  const langConfig = LANGUAGE_CONFIG[prefs.subjectLanguage];

  const handlePrefsChange = (patch: Partial<LearningPrefs>) => {
    const next = { ...prefs, ...patch };
    try {
      localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new Event(PREFS_EVENT));
    } catch {
      // Ignore storage quota errors
    }
  };

  const rawLocalChapters = useSyncExternalStore(
    subscribeChapters,
    getChaptersSnapshot,
    getChaptersServerSnapshot
  );
  const localChapters = useMemo(
    () => parseLocalChapters(rawLocalChapters),
    [rawLocalChapters]
  );

  const rawLocalAttempts = useSyncExternalStore(
    subscribeLocalAttempts,
    getLocalAttemptsSnapshot,
    getLocalAttemptsServerSnapshot
  );
  const localAttempts = useMemo(
    () => parseLocalAttempts(rawLocalAttempts),
    [rawLocalAttempts]
  );

  const rawProgress = useSyncExternalStore(
    subscribeLessonProgress,
    getLessonProgressSnapshot,
    getLessonProgressServerSnapshot
  );
  const progressMap = useMemo(
    () => parseLessonProgress(rawProgress),
    [rawProgress]
  );

  const loadCloudState = async () => {
    try {
      const usageRes = await fetch("/api/usage");
      if (!usageRes.ok) return;
      const usageData = await usageRes.json();

      setCloudEnabled(Boolean(usageData.cloudEnabled));
      if (usageData.authenticated && usageData.user) {
        setUserEmail(usageData.user.email ?? "Signed in");
        setQuota(usageData.quota ?? null);

        const chRes = await fetch("/api/chapters");
        if (chRes.ok) {
          const chData = await chRes.json();
          if (Array.isArray(chData.chapters)) {
            setCloudChapters(chData.chapters);
          }
        }
      } else {
        setUserEmail(null);
        setQuota(null);
        setCloudChapters([]);
      }
    } catch {
      // Fall back silently to local mode
    }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      if (!active) return;
      await loadCloudState();
    })();
    return () => {
      active = false;
    };
  }, []);

  // Combine cloud chapters (when signed in) with local demo/fallback chapters
  const savedChapters = useMemo(() => {
    if (cloudEnabled && userEmail) {
      const merged = [...cloudChapters];
      for (const localItem of localChapters) {
        if (!merged.some((c) => c.id === localItem.id)) {
          merged.push(localItem);
        }
      }
      return merged;
    }
    return localChapters;
  }, [cloudEnabled, userEmail, cloudChapters, localChapters]);

  const activeLesson = useMemo(() => {
    if (savedChapters.length === 0) return null;
    if (selectedChapterId) {
      return (
        savedChapters.find((item) => item.id === selectedChapterId) ??
        savedChapters[0]
      );
    }
    return savedChapters[0];
  }, [savedChapters, selectedChapterId]);

  // Remove the callback error from the URL after the user sees it
  useEffect(() => {
    if (!authErrorParam) return;
    try {
      const params = new URLSearchParams(window.location.search);
      params.delete("authError");
      const query = params.toString();
      window.history.replaceState(
        {},
        "",
        window.location.pathname + (query ? `?${query}` : "")
      );
    } catch {
      // Ignore malformed URLs
    }
  }, [authErrorParam]);

  // Open a saved lesson from a dashboard link like /?open=<chapterId>
  useEffect(() => {
    if (openedFromQuery.current || savedChapters.length === 0) return;
    try {
      const params = new URLSearchParams(window.location.search);
      const openId = params.get("open");
      if (!openId) return;
      const found = savedChapters.find((chapter) => chapter.id === openId);
      if (!found) return;
      openedFromQuery.current = true;
      const timer = window.setTimeout(() => {
        setSelectedChapterId(found.id);
        markChapterOpened(found.id);
        setActiveTab("lesson");
        window.history.replaceState({}, "", window.location.pathname);
        window.scrollTo({ top: 0, behavior: "smooth" });
      }, 0);
      return () => window.clearTimeout(timer);
    } catch {
      // Ignore malformed URLs
    }
  }, [savedChapters]);

  const scrollToTop = () => {
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const goToTab = (tab: ActiveTab) => {
    if ((tab === "lesson" || tab === "practice") && !activeLesson) return;
    setActiveTab(tab);
    scrollToTop();
  };

  const openChapter = (chapterId: string) => {
    setSelectedChapterId(chapterId);
    markChapterOpened(chapterId);
    setActiveTab("lesson");
    scrollToTop();
  };

  const startLearning = () => {
    setActiveTab("scan");
    scrollToTop();
  };

  const persistChapterLocally = (lesson: ChapterLesson) => {
    const filtered = localChapters.filter((item) => item.id !== lesson.id);
    const next = [lesson, ...filtered].slice(0, 15);
    writeChaptersToStorage(next);
    setSelectedChapterId(lesson.id);
  };

  const handleAddFiles = async (files: File[]) => {
    if (isProcessingRef.current || isAnalyzingRef.current) return;
    setErrorMsg(null);
    const imageFiles = files.filter((file) =>
      file.type.startsWith("image/")
    );
    if (imageFiles.length === 0) {
      setErrorMsg(
        "Please choose image files (JPG, PNG or HEIC) from your textbook."
      );
      return;
    }

    const remaining = MAX_PAGES - selectedImages.length;
    if (remaining <= 0) {
      setErrorMsg(
        `You can add up to ${MAX_PAGES} pages for one lesson. Remove a page first to add another.`
      );
      return;
    }

    const accepted = imageFiles.slice(0, remaining);
    const skipped = imageFiles.length - accepted.length;
    isProcessingRef.current = true;
    setIsProcessingImages(true);
    const compressedList: CompressedImageResult[] = [];
    let failedCount = 0;
    let hitMemoryLimit = false;

    try {
      // Compress one photo at a time so the browser never decodes many
      // full-resolution camera photos at once.
      for (const file of accepted) {
        try {
          compressedList.push(await compressImageFile(file, 1400, 0.8));
        } catch (err) {
          failedCount += 1;
          if (
            err instanceof Error &&
            /too large for this browser|memory/i.test(err.message)
          ) {
            hitMemoryLimit = true;
          }
        }
      }

      if (compressedList.length > 0) {
        setSelectedImages((prev) =>
          [...prev, ...compressedList].slice(0, MAX_PAGES)
        );
      }

      if (hitMemoryLimit) {
        setErrorMsg(
          "Your browser ran low on memory while preparing the photos. Close other tabs, then add fewer pages at once."
        );
      } else if (failedCount > 0) {
        setErrorMsg(
          `${failedCount} image${failedCount > 1 ? "s were" : " was"} not in a supported format and could not be added. Please use JPG or PNG photos.`
        );
      } else if (skipped > 0) {
        setErrorMsg(
          `You can add up to ${MAX_PAGES} pages. Added the first ${accepted.length} page${accepted.length > 1 ? "s" : ""}.`
        );
      }
    } finally {
      isProcessingRef.current = false;
      setIsProcessingImages(false);
    }
  };

  const handleReplaceImage = async (index: number, file: File) => {
    if (isProcessingRef.current || isAnalyzingRef.current) return;
    setErrorMsg(null);
    const previous = selectedImages[index];
    isProcessingRef.current = true;
    setIsProcessingImages(true);
    try {
      const compressed = await compressImageFile(file, 1400, 0.8);
      setSelectedImages((prev) =>
        prev.map((item, idx) => (idx === index ? compressed : item))
      );
      releaseImagePreview(previous);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Could not replace this page image."
      );
    } finally {
      isProcessingRef.current = false;
      setIsProcessingImages(false);
    }
  };

  const removeImage = (index: number) => {
    const image = selectedImages[index];
    releaseImagePreview(image);
    setSelectedImages((prev) => prev.filter((_, idx) => idx !== index));
  };

  const clearImages = () => {
    for (const image of selectedImages) {
      releaseImagePreview(image);
    }
    setSelectedImages([]);
  };

  const handleAnalyze = async (useDemo: boolean) => {
    if (isAnalyzingRef.current) return;
    if (!useDemo && selectedImages.length === 0) {
      setErrorMsg(
        `Please add at least one photo of your ${langConfig.label} textbook page, or try the free sample chapter.`
      );
      return;
    }

    const imagesToSend = useDemo ? [] : [...selectedImages];
    const totalBytes = imagesToSend.reduce(
      (sum, image) => sum + image.blob.size,
      0
    );
    if (totalBytes > 4 * 1024 * 1024) {
      setErrorMsg(
        "These pages are too large to send together. Remove one page and try again."
      );
      return;
    }

    isAnalyzingRef.current = true;
    setIsAnalyzing(true);
    setErrorMsg(null);
    setModeBanner(null);

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 120000);

    try {
      // Send each page as a binary Blob. This avoids building one large
      // JSON/base64 string in memory right when the scan starts.
      const form = new FormData();
      form.append("subjectLanguage", prefs.subjectLanguage);
      form.append("gradeLevel", String(prefs.gradeLevel));
      form.append("explanationLanguage", prefs.explanationLanguage);
      form.append("useDemo", String(useDemo));
      imagesToSend.forEach((image, index) => {
        form.append("images", image.blob, `page-${index + 1}.jpg`);
      });

      const response = await fetch("/api/analyze-chapter", {
        method: "POST",
        body: form,
        signal: controller.signal,
      });

      const rawText = await response.text();
      let data: Record<string, unknown> = {};
      try {
        data = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : {};
      } catch {
        data = {};
      }

      if (!response.ok) {
        if (data.quota) {
          setQuota(data.quota as QuotaStatus);
        }
        const fallback =
          response.status === 413
            ? "The page photos are too large to upload. Remove one page and try again."
            : response.status === 504 || response.status === 502 || response.status === 503
              ? "The scan service is busy right now. Your pages are still here. Please try again."
              : "Could not analyze chapter. Your pages are still here. Please try again.";
        throw new Error(
          typeof data.error === "string" && data.error ? data.error : fallback
        );
      }

      const lesson = data.lesson as ChapterLesson;
      if (data.quota) {
        setQuota(data.quota as QuotaStatus);
      }

      if (cloudEnabled && userEmail && !useDemo) {
        setCloudChapters((prev) => [
          lesson,
          ...prev.filter((c) => c.id !== lesson.id),
        ]);
        setSelectedChapterId(lesson.id);
        updateLessonProgress(lesson.id, {
          currentStep: 0,
          lastOpenedAt: new Date().toISOString(),
          completed: false,
        });
      } else {
        persistChapterLocally(lesson);
        updateLessonProgress(lesson.id, {
          currentStep: 0,
          lastOpenedAt: new Date().toISOString(),
          completed: false,
        });
      }

      for (const image of imagesToSend) {
        releaseImagePreview(image);
      }
      setSelectedImages([]);
      setActiveTab("lesson");
      scrollToTop();

      if (data.mode === "demo_fallback_no_api_key") {
        setModeBanner(
          `No GEMINI_API_KEY is set, so the sample Class 7 ${langConfig.label} chapter was loaded. Add the key to scan your own textbook.`
        );
      } else if (data.mode === "demo") {
        setModeBanner(
          `Loaded the sample Class 7 ${langConfig.label} chapter.`
        );
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setErrorMsg(
          "The scan took too long and was stopped. Your pages are still here. Please try again."
        );
      } else if (err instanceof TypeError) {
        setErrorMsg(
          "Could not reach the scan service. Check your internet connection. Your pages are still here."
        );
      } else {
        setErrorMsg(
          err instanceof Error ? err.message : "Chapter analysis failed."
        );
      }
    } finally {
      window.clearTimeout(timeoutId);
      isAnalyzingRef.current = false;
      setIsAnalyzing(false);
    }
  };

  const deleteSavedChapter = async (ch: ChapterLesson) => {
    setErrorMsg(null);
    try {
      if (cloudEnabled && userEmail && !ch.isDemo) {
        const res = await fetch(`/api/chapters?id=${encodeURIComponent(ch.id)}`, {
          method: "DELETE",
        });
        if (res.ok) {
          setCloudChapters((prev) => prev.filter((item) => item.id !== ch.id));
        }
      }

      const nextLocal = parseLocalChapters(getChaptersSnapshot()).filter(
        (item) => item.id !== ch.id
      );
      writeChaptersToStorage(nextLocal);
      clearChapterProgress(ch.id);
      if (selectedChapterId === ch.id) {
        setSelectedChapterId(null);
      }
      if (activeLesson?.id === ch.id && activeTab !== "home") {
        setActiveTab("home");
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not delete this lesson."
      );
    }
  };

  return (
    <div className="min-h-screen bg-[#fbfaff] pb-10">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => goToTab("home")}
            className="flex items-center gap-2.5 text-left"
            aria-label="LessonLens home"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-500 text-white shadow-md shadow-indigo-200">
              <IconGraduation className="h-5 w-5" />
            </span>
            <span>
              <span className="block text-base leading-tight font-extrabold tracking-tight text-slate-900">
                {APP_CONFIG.name}
              </span>
              <span className="hidden text-[10px] font-semibold tracking-wide text-slate-500 uppercase sm:block">
                {APP_CONFIG.badge} · French &amp; German
              </span>
            </span>
          </button>

          {activeTab === "home" ? (
            <nav className="flex flex-wrap items-center gap-2">
              <a
                href="#how-it-works"
                className="hidden rounded-xl px-3 py-2 text-sm font-semibold text-slate-600 hover:text-indigo-700 md:inline-block"
              >
                How it works
              </a>
              <Link
                href="/progress"
                className="rounded-xl px-3 py-2 text-sm font-semibold text-slate-600 hover:text-indigo-700"
              >
                Dashboard
              </Link>
              {APP_CONFIG.paymentsEnabled && (
                <Link
                  href="/pricing"
                  className="hidden rounded-xl px-3 py-2 text-sm font-semibold text-slate-600 hover:text-indigo-700 sm:inline-block"
                >
                  Exam Passes
                </Link>
              )}
              <button
                type="button"
                onClick={startLearning}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-extrabold text-white shadow-sm shadow-indigo-200 transition hover:bg-indigo-700"
              >
                <IconCamera className="h-4 w-4" />
                Start Learning
              </button>
            </nav>
          ) : (
            <nav className="flex flex-wrap items-center justify-end gap-2">
              <div className="flex items-center gap-1 rounded-2xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => goToTab("scan")}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold transition ${
                    activeTab === "scan"
                      ? "bg-white text-indigo-700 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <IconCamera className="h-3.5 w-3.5" />
                  Scan
                </button>
                <button
                  type="button"
                  disabled={!activeLesson}
                  onClick={() => goToTab("lesson")}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold transition disabled:opacity-40 ${
                    activeTab === "lesson"
                      ? "bg-white text-indigo-700 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <IconSparkles className="h-3.5 w-3.5" />
                  Lesson
                </button>
                <button
                  type="button"
                  disabled={!activeLesson}
                  onClick={() => goToTab("practice")}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold transition disabled:opacity-40 ${
                    activeTab === "practice"
                      ? "bg-white text-indigo-700 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <IconPen className="h-3.5 w-3.5" />
                  Practice
                </button>
              </div>
              <Link
                href="/progress"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 hover:text-indigo-700"
              >
                <IconChart className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Dashboard</span>
              </Link>
            </nav>
          )}
        </div>
      </header>

      {authErrorMsg && (
        <div className="mx-auto max-w-6xl px-4 pt-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
            <span>Sign-in error: {authErrorMsg}</span>
            <button
              type="button"
              onClick={() => setDismissedAuthError(authErrorParam)}
              className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 font-semibold text-amber-900 hover:bg-amber-100"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {activeTab === "home" ? (
        <>
          {modeBanner && (
            <div className="mx-auto max-w-6xl px-4 pt-4 sm:px-6">
              <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900">
                {modeBanner}
              </div>
            </div>
          )}
          <LandingHome
            prefs={prefs}
            onPrefsChange={handlePrefsChange}
            chapters={savedChapters}
            attempts={localAttempts}
            progressMap={progressMap}
            onStartLearning={startLearning}
            onOpenChapter={openChapter}
            onOpenProgress={() => {
              router.push("/progress");
            }}
            onDeleteChapter={deleteSavedChapter}
          />
        </>
      ) : (
        <main className="mx-auto max-w-5xl px-4 pt-5 sm:px-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => goToTab("home")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"
            >
              <IconArrowLeft className="h-3.5 w-3.5" />
              Back to home
            </button>
            {activeTab !== "scan" && activeLesson && (
              <span className="text-xs font-semibold text-slate-500">
                {activeLesson.chapterTitle}
              </span>
            )}
          </div>

          <AuthBar
            cloudEnabled={cloudEnabled}
            userEmail={userEmail}
            quota={quota}
            onSignedOut={() => {
              setUserEmail(null);
              setQuota(null);
              setCloudChapters([]);
            }}
          />

          {activeTab !== "scan" && modeBanner && (
            <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
              {modeBanner}
            </div>
          )}

          {activeTab === "scan" && (
            <ScanPanel
              prefs={prefs}
              onPrefsChange={handlePrefsChange}
              selectedImages={selectedImages}
              isProcessing={isProcessingImages}
              isAnalyzing={isAnalyzing}
              errorMsg={errorMsg}
              modeBanner={modeBanner}
              onAddFiles={handleAddFiles}
              onReplaceImage={handleReplaceImage}
              onRemoveImage={removeImage}
              onClearImages={clearImages}
              onAnalyze={handleAnalyze}
            />
          )}

          {activeTab === "lesson" &&
            (activeLesson ? (
              <LessonReader
                key={activeLesson.id}
                lesson={activeLesson}
                onGoToPractice={() => goToTab("practice")}
                onBackToHome={() => goToTab("home")}
              />
            ) : (
              <div className="rounded-3xl border border-dashed border-slate-200 bg-white p-8 text-center">
                <p className="text-sm text-slate-600">
                  Scan a textbook page to start a lesson.
                </p>
                <button
                  type="button"
                  onClick={() => goToTab("scan")}
                  className="mt-3 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-700"
                >
                  Scan a page
                </button>
              </div>
            ))}

          {activeTab === "practice" &&
            (activeLesson ? (
              <PracticeMode
                key={activeLesson.id}
                lesson={activeLesson}
                onQuotaUpdate={(nextQuota) => setQuota(nextQuota)}
              />
            ) : (
              <div className="rounded-3xl border border-dashed border-slate-200 bg-white p-8 text-center">
                <p className="text-sm text-slate-600">
                  Open a lesson before you start practice.
                </p>
                <button
                  type="button"
                  onClick={() => goToTab("scan")}
                  className="mt-3 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-700"
                >
                  Scan a page
                </button>
              </div>
            ))}
        </main>
      )}
    </div>
  );
}
