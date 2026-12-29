import { LANGUAGE_CONFIG } from "./languages";
import {
  readLessonProgress,
  updateLessonProgress,
} from "./lessonProgress";
import { saveLocalAttemptRecord } from "./progressLocal";
import type {
  ChapterLesson,
  ErrorTag,
  PracticeQuestion,
} from "./schemas";

export type PracticeKind = "mcq" | "fill_blank" | "vocabulary" | "short_answer";

export interface InteractiveQuestion {
  id: string;
  section: "A" | "B" | "C" | "D";
  sectionLabel: string;
  kind: PracticeKind;
  instruction?: string;
  prompt: string;
  passage?: string;
  clues?: string[];
  options?: string[];
  correctOptionIndex?: number;
  hint?: string;
  modelAnswer: string;
  acceptedAnswers: string[];
  explanation: string;
  isQuickCheck?: boolean;
}

export interface PracticeResponse {
  optionIndex?: number;
  text?: string;
}

export interface CheckResult {
  correct: boolean;
  correctAnswer: string;
  explanation: string;
}

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[.,!?;:"“”„()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenize(value: string): string[] {
  return normalizeText(value)
    .split(" ")
    .filter((token) => token.length > 1);
}

/**
 * Accepts the full model answer and simple alternatives such as
 * "l'eau (eau)" or "Vrai / Faux".
 */
function parseAcceptedAnswers(modelAnswer: string): string[] {
  const trimmed = modelAnswer.trim();
  const accepted = new Set<string>();
  if (!trimmed) return [];

  accepted.add(trimmed);
  const withoutParens = trimmed.replace(/\([^)]*\)/g, "").trim();
  if (withoutParens) accepted.add(withoutParens);

  for (const match of trimmed.matchAll(/\(([^)]+)\)/g)) {
    const inside = match[1].trim();
    if (inside) accepted.add(inside);
  }

  const slashParts = withoutParens
    .split("/")
    .map((part) => part.trim())
    .filter(Boolean);
  if (slashParts.length > 1) {
    slashParts.forEach((part) => accepted.add(part));
  }

  return Array.from(accepted);
}

function rotateOptions(
  correct: string,
  distractors: string[],
  seed: number
): { options: string[]; correctOptionIndex: number } {
  const uniqueDistractors: string[] = [];
  for (const item of distractors) {
    if (
      item &&
      normalizeText(item) !== normalizeText(correct) &&
      !uniqueDistractors.some(
        (existing) => normalizeText(existing) === normalizeText(item)
      )
    ) {
      uniqueDistractors.push(item);
    }
  }

  const fallback = ["Not sure", "None of these"];
  for (const item of fallback) {
    if (uniqueDistractors.length >= 2) break;
    if (
      normalizeText(item) !== normalizeText(correct) &&
      !uniqueDistractors.some(
        (existing) => normalizeText(existing) === normalizeText(item)
      )
    ) {
      uniqueDistractors.push(item);
    }
  }

  const pairs = [
    { text: correct, isCorrect: true },
    ...uniqueDistractors.slice(0, 2).map((text) => ({
      text,
      isCorrect: false,
    })),
  ];
  const shift = ((seed % pairs.length) + pairs.length) % pairs.length;
  const rotated = [...pairs.slice(shift), ...pairs.slice(0, shift)];
  return {
    options: rotated.map((pair) => pair.text),
    correctOptionIndex: rotated.findIndex((pair) => pair.isCorrect),
  };
}

function fallbackExplanation(question: PracticeQuestion, answer: string): string {
  const hint = question.hint?.trim();
  return hint
    ? `The correct answer is “${answer}”. Tip: ${hint}`
    : `The correct answer is “${answer}”.`;
}

function mapExamQuestion(
  question: PracticeQuestion,
  section: "A" | "B" | "C" | "D",
  sectionLabel: string,
  extra?: { passage?: string; clues?: string[] }
): InteractiveQuestion {
  const explicitOptions =
    Array.isArray(question.options) && question.options.length >= 2
      ? question.options.map((option) => String(option)).filter(Boolean)
      : null;
  const hasExplicitAnswer =
    explicitOptions !== null &&
    typeof question.correctOptionIndex === "number" &&
    Number.isInteger(question.correctOptionIndex) &&
    question.correctOptionIndex >= 0 &&
    question.correctOptionIndex < explicitOptions.length;

  const base = {
    id: question.id,
    section,
    sectionLabel,
    instruction: question.instruction,
    prompt: question.prompt,
    passage: extra?.passage,
    clues: extra?.clues,
    hint: question.hint,
    modelAnswer: question.modelAnswer,
    acceptedAnswers: parseAcceptedAnswers(question.modelAnswer),
    isQuickCheck: false,
  };

  if (hasExplicitAnswer && explicitOptions) {
    const answerText = explicitOptions[question.correctOptionIndex as number];
    return {
      ...base,
      kind: "mcq",
      options: explicitOptions,
      correctOptionIndex: question.correctOptionIndex,
      explanation:
        question.explanation?.trim() || fallbackExplanation(question, answerText),
    };
  }

  if (question.type === "true_false") {
    const isGerman = question.prompt.toLowerCase().includes("richtig");
    const isFrench = question.prompt.toLowerCase().includes("vrai");
    const options = isGerman
      ? ["Richtig", "Falsch"]
      : isFrench
      ? ["Vrai", "Faux"]
      : ["True", "False"];
    const answerLower = question.modelAnswer.trim().toLowerCase();
    const isFalse =
      answerLower.startsWith("faux") ||
      answerLower.startsWith("falsch") ||
      answerLower.startsWith("false");
    const correctOptionIndex = isFalse ? 1 : 0;
    return {
      ...base,
      kind: "mcq",
      options,
      correctOptionIndex,
      explanation:
        question.explanation?.trim() ||
        fallbackExplanation(question, question.modelAnswer),
    };
  }

  if (/_{3,}/.test(question.prompt)) {
    return {
      ...base,
      kind: "fill_blank",
      explanation:
        question.explanation?.trim() ||
        fallbackExplanation(question, question.modelAnswer),
    };
  }

  if (question.type === "vocabulary") {
    return {
      ...base,
      kind: "vocabulary",
      explanation:
        question.explanation?.trim() ||
        fallbackExplanation(question, question.modelAnswer),
    };
  }

  return {
    ...base,
    kind: "short_answer",
    explanation:
      question.explanation?.trim() ||
      fallbackExplanation(question, question.modelAnswer),
  };
}

export function buildInteractiveQuestions(
  lesson: ChapterLesson
): InteractiveQuestion[] {
  const langConfig = LANGUAGE_CONFIG[lesson.subjectLanguage || "french"];
  const practice = lesson.examPractice;

  const sectionA = practice.sectionA_comprehension.questions.map((question) =>
    mapExamQuestion(
      question,
      "A",
      langConfig.sectionTitles.sectionA,
      { passage: practice.sectionA_comprehension.passageText }
    )
  );

  const sectionBQuestions: InteractiveQuestion[] = [
    {
      id: "sectionB",
      section: "B",
      sectionLabel: langConfig.sectionTitles.sectionB,
      kind: "short_answer",
      instruction: practice.sectionB_expression.wordLimitHint,
      prompt: practice.sectionB_expression.prompt,
      clues: practice.sectionB_expression.guidedClues,
      modelAnswer: practice.sectionB_expression.modelAnswer,
      acceptedAnswers: parseAcceptedAnswers(
        practice.sectionB_expression.modelAnswer
      ),
      explanation:
        "Compare your sentences with the model answer. Check spelling, accents/umlauts and verb endings.",
      isQuickCheck: false,
    },
  ];

  const sectionC = practice.sectionC_grammar.map((question) =>
    mapExamQuestion(question, "C", langConfig.sectionTitles.sectionC)
  );

  const sectionD = practice.sectionD_culture.map((question) =>
    mapExamQuestion(question, "D", langConfig.sectionTitles.sectionD)
  );

  return [...sectionA, ...sectionBQuestions, ...sectionC, ...sectionD];
}

export function checkAnswer(
  question: InteractiveQuestion,
  response: PracticeResponse
): CheckResult {
  const correctAnswer =
    question.kind === "mcq" &&
    question.options &&
    typeof question.correctOptionIndex === "number"
      ? question.options[question.correctOptionIndex] ||
        question.modelAnswer
      : question.modelAnswer;

  if (
    question.kind === "mcq" &&
    typeof question.correctOptionIndex === "number"
  ) {
    const correct = response.optionIndex === question.correctOptionIndex;
    return {
      correct,
      correctAnswer,
      explanation: question.explanation,
    };
  }

  const text = (response.text || "").trim();
  if (!text) {
    return {
      correct: false,
      correctAnswer,
      explanation: question.explanation,
    };
  }

  const normalizedUser = normalizeText(text);
  const accepted = question.acceptedAnswers.length
    ? question.acceptedAnswers
    : [question.modelAnswer];

  let correct = accepted.some(
    (answer) => normalizeText(answer) === normalizedUser
  );

  if (!correct && question.kind !== "fill_blank") {
    const userTokens = tokenize(text);
    const modelTokens = tokenize(question.modelAnswer);
    const meaningful = modelTokens.filter((token) => token.length > 1);
    if (meaningful.length >= 3 && userTokens.length > 0) {
      const userSet = new Set(userTokens);
      const matches = meaningful.filter((token) => userSet.has(token)).length;
      if (matches / meaningful.length >= 0.6) {
        correct = true;
      }
    }
  }

  return {
    correct,
    correctAnswer,
    explanation: question.explanation,
  };
}

export function formatResponseAnswer(
  question: InteractiveQuestion,
  response: PracticeResponse
): string {
  if (
    question.kind === "mcq" &&
    question.options &&
    typeof response.optionIndex === "number"
  ) {
    return question.options[response.optionIndex] || "Not answered";
  }
  return response.text?.trim() || "Not answered";
}

/**
 * Short multiple-choice checks shown inside the guided lesson. They are built
 * only from the scanned chapter's own lines and vocabulary.
 */
export function buildLessonKnowledgeChecks(
  lesson: ChapterLesson
): InteractiveQuestion[] {
  const langConfig = LANGUAGE_CONFIG[lesson.subjectLanguage || "french"];
  const checks: InteractiveQuestion[] = [];
  const translations = lesson.lines
    .map((line) => line.translation)
    .filter((text) => text.trim().length > 0);

  const linesWithTranslation = lesson.lines.filter(
    (line) =>
      line.targetText.trim().length > 0 &&
      line.translation.trim().length > 0 &&
      line.targetText.trim().length <= 140
  );

  for (const [index, line] of linesWithTranslation.slice(0, 2).entries()) {
    const distractors = translations.filter(
      (text) => text !== line.translation
    );
    const { options, correctOptionIndex } = rotateOptions(
      line.translation,
      [
        ...distractors.slice(0, 2),
        ...(checks[0]?.options || []).slice(0, 1),
      ],
      index + 1
    );
    checks.push({
      id: `quick-line-${index}`,
      section: "A",
      sectionLabel: "Quick check",
      kind: "mcq",
      prompt: `What does this line mean? “${line.targetText}”`,
      options,
      correctOptionIndex,
      hint: line.pronunciationTip,
      modelAnswer: line.translation,
      acceptedAnswers: [line.translation],
      explanation: `“${line.targetText}” means “${line.translation}”.`,
      isQuickCheck: true,
    });
  }

  const vocabSeen = new Set<string>();
  const vocabItems: Array<{ word: string; meaning: string }> = [];
  for (const line of lesson.lines) {
    for (const item of line.wordBreakdown) {
      const key = normalizeText(item.word);
      if (!key || vocabSeen.has(key)) continue;
      vocabSeen.add(key);
      if (item.word.trim() && item.meaning.trim()) {
        vocabItems.push({ word: item.word, meaning: item.meaning });
      }
    }
  }
  const meanings = vocabItems.map((item) => item.meaning);

  for (const [index, item] of vocabItems.entries()) {
    if (checks.length >= 4) break;
    const { options, correctOptionIndex } = rotateOptions(
      item.meaning,
      meanings.filter((meaning) => meaning !== item.meaning),
      index + 2
    );
    checks.push({
      id: `quick-vocab-${index}`,
      section: "B",
      sectionLabel: "Quick check",
      kind: "mcq",
      prompt: `What does “${item.word}” mean in ${langConfig.label}?`,
      options,
      correctOptionIndex,
      modelAnswer: item.meaning,
      acceptedAnswers: [item.meaning],
      explanation: `“${item.word}” means “${item.meaning}”.`,
      isQuickCheck: true,
    });
    if (checks.length >= 3) break;
  }

  if (checks.length === 0) {
    return buildInteractiveQuestions(lesson)
      .filter((question) => question.kind === "mcq")
      .slice(0, 3)
      .map((question) => ({ ...question, isQuickCheck: true }));
  }

  return checks.slice(0, 3);
}

function errorTagForMissedQuestion(question: InteractiveQuestion): ErrorTag {
  if (question.kind === "vocabulary") return "vocabulary";
  if (question.kind === "fill_blank" || question.section === "C") {
    return "grammar_rule";
  }
  if (question.section === "D") return "vocabulary";
  if (question.kind === "short_answer" || question.section === "B") {
    return "incomplete";
  }
  return "vocabulary";
}

export function saveQuickPracticeAttempt(params: {
  lesson: ChapterLesson;
  questions: InteractiveQuestion[];
  results: Array<{ question: InteractiveQuestion; correct: boolean }>;
}) {
  const { lesson, questions, results } = params;
  const score = results.filter((item) => item.correct).length;
  const maxScore = questions.length;
  if (maxScore === 0) return;
  const percent = Math.round((score / maxScore) * 100);
  const missed = results.filter((item) => !item.correct);
  const missedTags = Array.from(
    new Set(missed.map((item) => errorTagForMissedQuestion(item.question)))
  );

  let nextStepTip = "Great work! Try the chapter once more to keep it fresh.";
  if (missed.length > 0) {
    if (missed.some((item) => item.question.section === "C" || item.question.kind === "fill_blank")) {
      nextStepTip =
        "Revise the grammar cards in the lesson, then retry the grammar questions.";
    } else if (missed.some((item) => item.question.kind === "vocabulary")) {
      nextStepTip =
        "Listen to the vocabulary cards again and write each word once.";
    } else if (missed.some((item) => item.question.kind === "short_answer")) {
      nextStepTip =
        "Read the model answer and write 3-4 full sentences from the chapter.";
    } else {
      nextStepTip =
        "Re-read the chapter lines and their translations, then try again.";
    }
  }

  const overallVerdict =
    percent >= 80
      ? `Excellent! You answered ${score} of ${maxScore} correctly.`
      : percent >= 50
      ? `Good effort. You answered ${score} of ${maxScore} correctly.`
      : `Keep practising. You answered ${score} of ${maxScore} correctly.`;

  const now = new Date().toISOString();
  saveLocalAttemptRecord({
    id: `quiz-${Date.now()}`,
    chapterId: lesson.id,
    chapterTitle: lesson.chapterTitle,
    subjectLanguage: lesson.subjectLanguage || "french",
    gradeLevel: lesson.gradeLevel,
    mode: "quick_practice",
    score,
    maxScore,
    overallVerdict,
    nextStepTip,
    errorTags: missedTags,
    createdAt: now,
  });

  const existing = readExistingBest(lesson.id);
  if (!existing || score / maxScore >= existing.score / existing.maxScore) {
    updateLessonProgress(lesson.id, {
      quizBest: { score, maxScore, at: now },
      lastOpenedAt: now,
    });
  } else {
    updateLessonProgress(lesson.id, { lastOpenedAt: now });
  }
}

function readExistingBest(chapterId: string) {
  return readLessonProgress()[chapterId]?.quizBest;
}

export const PRACTICE_MODE_LABELS: Record<string, string> = {
  typed: "AI Teacher Check",
  notebook_photo: "Notebook Photo Check",
  demo: "Sample Check",
  quick_practice: "Quick Practice",
};
