import type { LessonProgressMap } from "./lessonProgress";
import {
  computeProgressSummary,
  type PracticeAttemptRecord,
  type ProgressSummary,
} from "./progressUtils";
import type { ChapterLesson } from "./schemas";

export interface LearningStats {
  totalChapters: number;
  completedChapters: number;
  openedChapters: number;
  completionPercent: number;
  summary: ProgressSummary;
}

export function sortChaptersByNewest(chapters: ChapterLesson[]): ChapterLesson[] {
  return [...chapters].sort(
    (a, b) =>
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export function getContinueChapter(
  chapters: ChapterLesson[],
  progress: LessonProgressMap
): ChapterLesson | null {
  if (chapters.length === 0) return null;
  const withProgress = chapters.filter((chapter) => progress[chapter.id]);
  if (withProgress.length === 0) {
    return sortChaptersByNewest(chapters)[0];
  }
  const sorted = [...withProgress].sort((a, b) => {
    const aTime = new Date(
      progress[a.id]?.lastOpenedAt || a.createdAt
    ).getTime();
    const bTime = new Date(
      progress[b.id]?.lastOpenedAt || b.createdAt
    ).getTime();
    return bTime - aTime;
  });
  return sorted[0];
}

export function computeLearningStats(
  chapters: ChapterLesson[],
  attempts: PracticeAttemptRecord[],
  progress: LessonProgressMap
): LearningStats {
  const totalChapters = chapters.length;
  const completedChapters = chapters.filter(
    (chapter) => progress[chapter.id]?.completed
  ).length;
  const openedChapters = chapters.filter(
    (chapter) =>
      progress[chapter.id]?.lastOpenedAt && !progress[chapter.id]?.completed
  ).length;
  const completionPercent =
    totalChapters > 0
      ? Math.round((completedChapters / totalChapters) * 100)
      : 0;

  const summary = computeProgressSummary(
    chapters.map((chapter) => ({
      subjectLanguage: chapter.subjectLanguage || "french",
    })),
    attempts
  );

  return {
    totalChapters,
    completedChapters,
    openedChapters,
    completionPercent,
    summary,
  };
}
