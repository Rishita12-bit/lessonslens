export interface InlineImageInput {
  mimeType: string;
  base64: string;
}

interface GeminiGenerateParams {
  prompt: string;
  images?: InlineImageInput[];
  responseSchema: unknown;
  temperature?: number;
  timeoutMs?: number;
}

export class GeminiApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "GeminiApiError";
    this.status = status;
  }
}

const TRANSIENT_STATUSES = new Set([429, 500, 502, 503, 504]);
const RETRY_DELAYS_MS = [0, 1200, 2500];
const DEFAULT_TIMEOUT_MS = 25_000;

function stripDataUrl(value: string): string {
  const comma = value.indexOf(",");
  return comma >= 0 ? value.slice(comma + 1) : value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Calls Google Gemini REST API with structured JSON output.
 * Uses native fetch so no extra SDK version conflicts occur.
 */
export async function callGeminiStructured<T>({
  prompt,
  images = [],
  responseSchema,
  temperature = 0.2,
  timeoutMs = DEFAULT_TIMEOUT_MS,
}: GeminiGenerateParams): Promise<T> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("MISSING_GEMINI_API_KEY");
  }

  const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const parts: Array<
    | { text: string }
    | { inline_data: { mime_type: string; data: string } }
  > = [{ text: prompt }];

  for (const img of images) {
    parts.push({
      inline_data: {
        mime_type: img.mimeType || "image/jpeg",
        data: stripDataUrl(img.base64),
      },
    });
  }

  const requestBody = JSON.stringify({
    contents: [{ role: "user", parts }],
    generationConfig: {
      temperature,
      responseMimeType: "application/json",
      responseSchema,
    },
  });

  let lastStatus = 0;

  for (let attempt = 0; attempt < RETRY_DELAYS_MS.length; attempt++) {
    if (RETRY_DELAYS_MS[attempt] > 0) {
      await sleep(RETRY_DELAYS_MS[attempt]);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const attemptStartedAt = Date.now();

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: requestBody,
        signal: controller.signal,
      });

      if (response.ok) {
        const payload = (await response.json()) as {
          candidates?: Array<{
            content?: { parts?: Array<{ text?: string }> };
            finishReason?: string;
          }>;
        };
        const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!rawText) {
          throw new GeminiApiError(502, "Gemini returned an empty response.");
        }
        try {
          return JSON.parse(rawText) as T;
        } catch {
          throw new GeminiApiError(
            502,
            "Gemini returned an incomplete response. Please try again."
          );
        }
      }

      lastStatus = response.status;
      // Read only a short piece of the error body for server logs.
      const errorBody = (await response.text()).slice(0, 300);
      const transient = TRANSIENT_STATUSES.has(response.status);

      console.warn(
        "[gemini] request failed",
        JSON.stringify({
          attempt: attempt + 1,
          status: response.status,
          durationMs: Date.now() - attemptStartedAt,
          transient,
        })
      );

      if (!transient || attempt === RETRY_DELAYS_MS.length - 1) {
        if (response.status === 429) {
          throw new GeminiApiError(
            429,
            "Gemini is getting too many requests right now. Please wait a few seconds and try again."
          );
        }
        if (response.status === 503 || response.status === 502) {
          throw new GeminiApiError(
            503,
            `Gemini (${model}) is busy right now. Please try again in a few seconds.`
          );
        }
        if (response.status === 504) {
          throw new GeminiApiError(
            504,
            "Gemini did not answer in time. Please try again."
          );
        }
        console.error(
          "[gemini] non-retryable error",
          JSON.stringify({
            status: response.status,
            bodyPreview: errorBody
              .replace(/key=[^&\s"']+/gi, "key=[redacted]")
              .replace(/Bearer\s+[A-Za-z0-9._-]+/g, "Bearer [redacted]"),
          })
        );
        throw new GeminiApiError(
          502,
          "The AI service rejected the request. Please try again in a moment."
        );
      }
    } catch (error) {
      if (error instanceof GeminiApiError) {
        throw error;
      }

      const aborted =
        error instanceof Error &&
        (error.name === "AbortError" || error.name === "TimeoutError");

      console.warn(
        "[gemini] request error",
        JSON.stringify({
          attempt: attempt + 1,
          timedOut: aborted,
          durationMs: Date.now() - attemptStartedAt,
        })
      );

      const transient = aborted || error instanceof TypeError;
      if (!transient || attempt === RETRY_DELAYS_MS.length - 1) {
        if (aborted) {
          throw new GeminiApiError(
            504,
            "Gemini did not answer in time. Please try again."
          );
        }
        throw new GeminiApiError(
          502,
          "Could not reach Gemini. Check the internet connection and try again."
        );
      }
    } finally {
      clearTimeout(timer);
    }
  }

  throw new GeminiApiError(
    lastStatus || 502,
    "Gemini request failed. Please try again."
  );
}
