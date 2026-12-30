import { NextRequest, NextResponse } from "next/server";
import { APP_CONFIG } from "@/lib/appConfig";
import { getDemoChapterLesson } from "@/lib/demoData";
import { callGeminiStructured, GeminiApiError, InlineImageInput } from "@/lib/gemini";
import { buildExtractionPrompt, buildLessonPrompt } from "@/lib/prompts";
import {
  ChapterLesson,
  EXTRACTED_CHAPTER_JSON_SCHEMA,
  ExtractedChapter,
  ExplanationLanguage,
  GradeLevel,
  LESSON_JSON_SCHEMA,
  SubjectLanguage,
} from "@/lib/schemas";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getUserQuotaStatus, recordUsageEvent } from "@/lib/usageLimits";

export const maxDuration = 60;

const MAX_IMAGE_FILES = 5;
const MAX_SINGLE_IMAGE_BYTES = 2 * 1024 * 1024;
const MAX_TOTAL_IMAGE_BYTES = 4 * 1024 * 1024;

interface AnalyzeChapterRequestBody {
  images?: InlineImageInput[];
  subjectLanguage?: SubjectLanguage;
  gradeLevel?: GradeLevel;
  explanationLanguage?: ExplanationLanguage;
  useDemo?: boolean;
}

interface ParsedAnalyzeRequest {
  images: InlineImageInput[];
  imageBytes: number;
  subjectLanguage: SubjectLanguage;
  gradeLevel: GradeLevel;
  explanationLanguage: ExplanationLanguage;
  useDemo: boolean;
}

class AnalyzeRequestError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "AnalyzeRequestError";
    this.status = status;
  }
}

function stripDataUrl(value: string): string {
  const comma = value.indexOf(",");
  return comma >= 0 ? value.slice(comma + 1) : value;
}

function parseGrade(value: unknown): GradeLevel {
  const grade = Number(value);
  return grade === 6 || grade === 7 || grade === 8 ? grade : 7;
}

async function parseAnalyzeRequest(
  request: NextRequest
): Promise<ParsedAnalyzeRequest> {
  const contentType = request.headers.get("content-type") || "";
  const images: InlineImageInput[] = [];
  let imageBytes = 0;
  let subjectLanguage: SubjectLanguage = "french";
  let gradeLevel: GradeLevel = 7;
  let explanationLanguage: ExplanationLanguage = "english";
  let useDemo = false;

  if (contentType.includes("multipart/form-data")) {
    const form = await request.formData();
    subjectLanguage = form.get("subjectLanguage") === "german" ? "german" : "french";
    gradeLevel = parseGrade(form.get("gradeLevel"));
    explanationLanguage =
      form.get("explanationLanguage") === "hinglish" ? "hinglish" : "english";
    useDemo = form.get("useDemo") === "true";

    const entries = form.getAll("images").filter((entry) => typeof entry !== "string");
    if (entries.length > MAX_IMAGE_FILES) {
      throw new AnalyzeRequestError(
        400,
        `You can add up to ${MAX_IMAGE_FILES} pages for one lesson.`
      );
    }

    for (const entry of entries) {
      if (!entry.type.startsWith("image/")) {
        throw new AnalyzeRequestError(400, "Please upload image files (JPG or PNG).");
      }
      if (entry.size === 0) {
        throw new AnalyzeRequestError(
          400,
          "One of the pages is empty. Please add the photo again."
        );
      }
      if (entry.size > MAX_SINGLE_IMAGE_BYTES) {
        throw new AnalyzeRequestError(
          413,
          "One page photo is too large. Remove it and add it again."
        );
      }
      imageBytes += entry.size;
      if (imageBytes > MAX_TOTAL_IMAGE_BYTES) {
        throw new AnalyzeRequestError(
          413,
          "The pages are too large to send together. Remove one page and try again."
        );
      }
      const buffer = Buffer.from(await entry.arrayBuffer());
      images.push({
        mimeType: entry.type === "image/png" ? "image/png" : "image/jpeg",
        base64: buffer.toString("base64"),
      });
    }
  } else {
    const body = (await request.json()) as AnalyzeChapterRequestBody;
    subjectLanguage = body.subjectLanguage === "german" ? "german" : "french";
    gradeLevel = parseGrade(body.gradeLevel);
    explanationLanguage =
      body.explanationLanguage === "hinglish" ? "hinglish" : "english";
    useDemo = Boolean(body.useDemo);
    const rawImages = Array.isArray(body.images)
      ? body.images.slice(0, MAX_IMAGE_FILES)
      : [];

    for (const image of rawImages) {
      if (!image || typeof image.base64 !== "string" || !image.base64.trim()) {
        continue;
      }
      const cleanBase64 = stripDataUrl(image.base64);
      const bytes = Math.floor((cleanBase64.length * 3) / 4);
      if (bytes > MAX_SINGLE_IMAGE_BYTES) {
        throw new AnalyzeRequestError(
          413,
          "One page photo is too large. Remove it and add it again."
        );
      }
      imageBytes += bytes;
      if (imageBytes > MAX_TOTAL_IMAGE_BYTES) {
        throw new AnalyzeRequestError(
          413,
          "The pages are too large to send together. Remove one page and try again."
        );
      }
      images.push({
        mimeType:
          typeof image.mimeType === "string" && image.mimeType.startsWith("image/")
            ? image.mimeType
            : "image/jpeg",
        base64: cleanBase64,
      });
    }
  }

  return {
    images,
    imageBytes,
    subjectLanguage,
    gradeLevel,
    explanationLanguage,
    useDemo,
  };
}

function describeError(error: unknown): { name: string; message: string } {
  const name = error instanceof Error ? error.name : typeof error;
  let message = error instanceof Error ? error.message : String(error);
  message = message
    .replace(/key=[^&\s"']+/gi, "key=[redacted]")
    .replace(/Bearer\s+[A-Za-z0-9._-]+/g, "Bearer [redacted]");
  if (message.length > 400) {
    message = `${message.slice(0, 400)}…`;
  }
  return { name, message };
}

export async function POST(request: NextRequest) {
  const startedAt = Date.now();
  const logEvent = (event: string, extra: Record<string, unknown> = {}) => {
    console.info(
      `[analyze-chapter] ${event}`,
      JSON.stringify({ durationMs: Date.now() - startedAt, ...extra })
    );
  };

  try {
    const parsed = await parseAnalyzeRequest(request);
    const {
      images,
      imageBytes,
      subjectLanguage,
      gradeLevel,
      explanationLanguage,
      useDemo,
    } = parsed;

    logEvent("request_received", {
      imageCount: images.length,
      imageBytes,
      useDemo,
    });

    // Allow instant testing via Demo Mode or when GEMINI_API_KEY is not configured yet
    if (useDemo || !process.env.GEMINI_API_KEY?.trim()) {
      const demo = getDemoChapterLesson(subjectLanguage, explanationLanguage);
      logEvent("demo_response", { mode: useDemo ? "demo" : "demo_fallback_no_api_key" });
      return NextResponse.json({
        lesson: {
          ...demo,
          id: `demo-${subjectLanguage}-${Date.now()}`,
          createdAt: new Date().toISOString(),
          gradeLevel,
        },
        mode: useDemo ? "demo" : "demo_fallback_no_api_key",
      });
    }

    if (images.length === 0) {
      return NextResponse.json(
        { error: "Please upload 1 to 5 textbook page photos." },
        { status: 400 }
      );
    }

    // Enforce Auth + 30-day usage limits whenever Supabase is configured
    const cloudEnabled = isSupabaseConfigured();
    const supabase = cloudEnabled ? await createServerSupabaseClient() : null;
    let userId: string | null = null;

    if (cloudEnabled && supabase) {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        logEvent("unauthenticated");
        return NextResponse.json(
          {
            error:
              "Please sign in first to scan your textbook chapter (or try the free Sample Chapter without signing in).",
          },
          { status: 401 }
        );
      }

      userId = user.id;
      const quota = await getUserQuotaStatus(supabase, userId);
      if (!quota.canScan) {
        logEvent("quota_exceeded", { scansUsed: quota.scansUsed, scansLimit: quota.scansLimit });
        const upgradeHint = APP_CONFIG.paymentsEnabled
          ? "Visit Exam Passes to upgrade."
          : "Free beta monthly limit reached; resets on a rolling 30-day window.";
        return NextResponse.json(
          {
            error: `Scan limit reached (${quota.scansUsed}/${quota.scansLimit} chapters used in the last 30 days). ${upgradeHint}`,
            quota,
          },
          { status: 429 }
        );
      }
    }

    // Step 1: Grounded verbatim extraction from textbook images
    const extractionStartedAt = Date.now();
    let extracted: ExtractedChapter;
    try {
      extracted = await callGeminiStructured<ExtractedChapter>({
        prompt: buildExtractionPrompt(gradeLevel, subjectLanguage),
        images,
        responseSchema: EXTRACTED_CHAPTER_JSON_SCHEMA,
        temperature: 0.1,
      });
      logEvent("extraction_ok", { stageMs: Date.now() - extractionStartedAt });
    } catch (error) {
      logEvent("extraction_failed", {
        stageMs: Date.now() - extractionStartedAt,
        ...describeError(error),
      });
      throw error;
    }

    // Step 2: Generate CBSE Class 6-8 structured lesson + Section A-D exam practice
    const lessonStartedAt = Date.now();
    let generatedLesson: Omit<
      ChapterLesson,
      | "id"
      | "createdAt"
      | "subjectLanguage"
      | "gradeLevel"
      | "explanationLanguage"
    >;
    try {
      generatedLesson = await callGeminiStructured<
        Omit<
          ChapterLesson,
          | "id"
          | "createdAt"
          | "subjectLanguage"
          | "gradeLevel"
          | "explanationLanguage"
        >
      >({
        prompt: buildLessonPrompt(
          extracted,
          gradeLevel,
          subjectLanguage,
          explanationLanguage
        ),
        responseSchema: LESSON_JSON_SCHEMA,
        temperature: 0.25,
      });
      logEvent("lesson_ok", { stageMs: Date.now() - lessonStartedAt });
    } catch (error) {
      logEvent("lesson_failed", {
        stageMs: Date.now() - lessonStartedAt,
        ...describeError(error),
      });
      throw error;
    }

    let lesson: ChapterLesson = {
      id: `ch-${subjectLanguage}-${Date.now()}`,
      createdAt: new Date().toISOString(),
      subjectLanguage,
      gradeLevel,
      explanationLanguage,
      ...generatedLesson,
    };

    let updatedQuota = null;

    // Save extracted structured study lesson to Supabase (raw photos are NOT stored)
    if (supabase && userId) {
      const { data: inserted } = await supabase
        .from("chapters")
        .insert({
          user_id: userId,
          subject_language: subjectLanguage,
          grade_level: gradeLevel,
          explanation_language: explanationLanguage,
          chapter_title: lesson.chapterTitle,
          extracted_json: extracted,
          lesson_json: lesson,
        })
        .select("id, created_at")
        .single();

      if (inserted) {
        lesson = {
          ...lesson,
          id: inserted.id,
          createdAt: inserted.created_at,
        };
      }

      await recordUsageEvent(supabase, userId, "chapter_scan");
      updatedQuota = await getUserQuotaStatus(supabase, userId);
    }

    logEvent("success", { savedToCloud: Boolean(supabase && userId) });

    return NextResponse.json({
      lesson,
      quota: updatedQuota,
      mode: "live_gemini",
    });
  } catch (error) {
    logEvent("error", describeError(error));

    if (error instanceof AnalyzeRequestError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }

    if (error instanceof GeminiApiError) {
      if (error.status === 429) {
        return NextResponse.json(
          {
            error:
              "Gemini is getting too many requests right now. Please wait a few seconds and try again. Your pages are still here.",
          },
          { status: 429 }
        );
      }
      if (error.status === 504) {
        return NextResponse.json(
          {
            error:
              "The scan took too long. Your pages are still here. Please try again.",
          },
          { status: 504 }
        );
      }
      return NextResponse.json(
        {
          error:
            "The AI service is busy right now. Your pages are still here. Please try again in a few seconds.",
        },
        { status: 503 }
      );
    }

    return NextResponse.json(
      {
        error:
          "Could not analyze the chapter right now. Your pages are still here. Please try again.",
      },
      { status: 500 }
    );
  }
}
