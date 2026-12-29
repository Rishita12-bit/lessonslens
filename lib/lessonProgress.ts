/**
 * Local learning progress per chapter. Only real actions are stored:
 * opening a lesson, moving through the guided steps, quick-check results,
 * and the student's explicit "Mark lesson complete" action.
 */
export interface ChapterLessonProgress {
  completed: boolean;
  completedAt?: string;
  currentStep?: number;
  lastOpenedAt?: string;
  quizBest?: {
    score: number;
    maxScore: number;
    at: string;
  };
}

export type LessonProgressMap = Record<string, ChapterLessonProgress>;

export const LESSON_PROGRESS_KEY = "lessonlens_progress_v1";
export const LESSON_PROGRESS_EVENT = "lessonlens_progress_updated";

export function subscribeLessonProgress(onStoreChange: () => void) {
  if (typeof window === "undefined") return () => {};
  const handler = () => onStoreChange();
  window.addEventListener("storage", handler);
  window.addEventListener(LESSON_PROGRESS_EVENT, handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener(LESSON_PROGRESS_EVENT, handler);
  };
}

export function getLessonProgressSnapshot(): string {
  if (typeof window === "undefined") return "{}";
  try {
    return localStorage.getItem(LESSON_PROGRESS_KEY) || "{}";
  } catch {
    return "{}";
  }
}

export function getLessonProgressServerSnapshot(): string {
  return "{}";
}

export function parseLessonProgress(raw: string): LessonProgressMap {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    return parsed as LessonProgressMap;
  } catch {
    return {};
  }
}

export function readLessonProgress(): LessonProgressMap {
  return parseLessonProgress(getLessonProgressSnapshot());
}

function writeLessonProgress(map: LessonProgressMap) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(LESSON_PROGRESS_KEY, JSON.stringify(map));
    window.dispatchEvent(new Event(LESSON_PROGRESS_EVENT));
  } catch {
    // Ignore storage quota errors
  }
}

export function updateLessonProgress(
  chapterId: string,
  patch: Partial<ChapterLessonProgress>
) {
  if (!chapterId || typeof window === "undefined") return;
  const map = readLessonProgress();
  const current = map[chapterId] || { completed: false };
  const next: ChapterLessonProgress = { ...current, ...patch };
  writeLessonProgress({ ...map, [chapterId]: next });
}

export function markChapterOpened(chapterId: string) {
  if (!chapterId) return;
  const existing = readLessonProgress()[chapterId];
  updateLessonProgress(chapterId, {
    lastOpenedAt: new Date().toISOString(),
    completed: existing?.completed ?? false,
  });
}

export function markChapterCompleted(chapterId: string) {
  if (!chapterId) return;
  const existing = readLessonProgress()[chapterId];
  updateLessonProgress(chapterId, {
    completed: true,
    completedAt: existing?.completedAt || new Date().toISOString(),
    currentStep: 5,
    lastOpenedAt: new Date().toISOString(),
  });
}

export function clearChapterProgress(chapterId: string) {
  if (!chapterId || typeof window === "undefined") return;
  const map = readLessonProgress();
  if (!(chapterId in map)) return;
  delete map[chapterId];
  writeLessonProgress(map);
}

export function clearAllLessonProgress() {
  if (typeof window === "undefined") return;
  writeLessonProgress({});
}
