import { extractErrorTags, PracticeAttemptRecord } from "./progressUtils";
import { ChapterLesson, NotebookGradeResult } from "./schemas";

const ATTEMPTS_STORAGE_KEY = "cbse_lang_attempts_v1";
const ATTEMPTS_EVENT = "lessonlens_attempts_updated";

function notifyAttemptsUpdated() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(ATTEMPTS_EVENT));
}

export function subscribeLocalAttempts(onStoreChange: () => void) {
  if (typeof window === "undefined") return () => {};
  const handler = () => onStoreChange();
  window.addEventListener("storage", handler);
  window.addEventListener(ATTEMPTS_EVENT, handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener(ATTEMPTS_EVENT, handler);
  };
}

export function getLocalAttemptsSnapshot(): string {
  if (typeof window === "undefined") return "[]";
  try {
    return localStorage.getItem(ATTEMPTS_STORAGE_KEY) || "[]";
  } catch {
    return "[]";
  }
}

export function getLocalAttemptsServerSnapshot(): string {
  return "[]";
}

export function readLocalAttempts(): PracticeAttemptRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(ATTEMPTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as PracticeAttemptRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalAttemptRecord(record: PracticeAttemptRecord) {
  if (typeof window === "undefined") return;
  try {
    const existing = readLocalAttempts();
    const next = [record, ...existing].slice(0, 40);
    localStorage.setItem(ATTEMPTS_STORAGE_KEY, JSON.stringify(next));
    notifyAttemptsUpdated();
  } catch {
    // Ignore storage quota errors
  }
}

export function saveLocalAttempt(params: {
  lesson: ChapterLesson;
  mode: "typed" | "notebook_photo" | "demo";
  result: NotebookGradeResult;
}) {
  if (typeof window === "undefined") return;
  const { lesson, mode, result } = params;
  const record: PracticeAttemptRecord = {
    id: `att-${Date.now()}`,
    chapterId: lesson.id,
    chapterTitle: lesson.chapterTitle,
    subjectLanguage: lesson.subjectLanguage || "french",
    gradeLevel: lesson.gradeLevel,
    mode,
    score: result.score,
    maxScore: result.maxScore,
    overallVerdict: result.overallVerdict,
    nextStepTip: result.nextStepTip,
    errorTags: extractErrorTags(result),
    createdAt: new Date().toISOString(),
  };

  saveLocalAttemptRecord(record);
}

export function clearLocalAttempts() {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(ATTEMPTS_STORAGE_KEY);
    notifyAttemptsUpdated();
  } catch {
    // Ignore
  }
}
