export interface CompressedImageResult {
  id: string;
  mimeType: string;
  blob: Blob;
  previewUrl: string;
  originalKb: number;
  compressedKb: number;
}

/** Keep each compressed page small enough for mobile memory and the 4.5 MB upload limit. */
const MAX_COMPRESSED_BYTES = 420 * 1024;

let idCounter = 0;

function createImageId(): string {
  idCounter += 1;
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `page-${Date.now()}-${idCounter}`;
}

interface DecodedImage {
  source: CanvasImageSource;
  width: number;
  height: number;
  close: () => void;
}

/**
 * Decodes the file without creating a base64 data URL.
 * createImageBitmap decodes off the main thread and applies EXIF rotation.
 */
async function decodeImage(file: File): Promise<DecodedImage> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, {
        imageOrientation: "from-image",
      });
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        close: () => bitmap.close(),
      };
    } catch {
      // Fall through to the <img> path for older browsers.
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error("Invalid image format."));
      element.src = objectUrl;
    });
    const width = image.naturalWidth || image.width;
    const height = image.naturalHeight || image.height;
    return {
      source: image,
      width,
      height,
      close: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (error) {
    URL.revokeObjectURL(objectUrl);
    throw error;
  }
}

function canvasToJpegBlob(
  canvas: HTMLCanvasElement,
  quality: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error("Could not compress the image in this browser."));
        }
      },
      "image/jpeg",
      quality
    );
  });
}

function isMemoryFailure(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const text = `${error.name} ${error.message}`.toLowerCase();
  return (
    text.includes("memory") ||
    text.includes("allocation") ||
    text.includes("decode") ||
    text.includes("invalid image dimensions")
  );
}

/**
 * Compresses a phone camera textbook photo on-device before upload.
 * Decodes one image at a time and returns a small JPEG Blob plus an object URL
 * preview. No base64 string is kept in React state.
 */
export async function compressImageFile(
  file: File,
  maxDimension = 1400,
  quality = 0.8
): Promise<CompressedImageResult> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please choose an image file (JPG, PNG or HEIC).");
  }

  const originalKb = Math.max(1, Math.round(file.size / 1024));
  let decoded: DecodedImage | null = null;
  let canvas: HTMLCanvasElement | null = null;

  try {
    decoded = await decodeImage(file);
    if (!decoded.width || !decoded.height) {
      throw new Error("Invalid image dimensions.");
    }

    const longestSide = Math.max(decoded.width, decoded.height);
    const scale = Math.min(1, maxDimension / longestSide);
    const targetWidth = Math.max(1, Math.round(decoded.width * scale));
    const targetHeight = Math.max(1, Math.round(decoded.height * scale));

    canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Canvas is unavailable in this browser.");
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(decoded.source, 0, 0, targetWidth, targetHeight);

    // Step down quality only when the page is still too large.
    const qualities = [Math.min(quality, 0.8), 0.68, 0.58];
    let blob: Blob | null = null;
    for (const candidateQuality of qualities) {
      const candidate = await canvasToJpegBlob(canvas, candidateQuality);
      blob = candidate;
      if (candidate.size <= MAX_COMPRESSED_BYTES) break;
    }
    if (!blob) {
      throw new Error("Could not compress the image in this browser.");
    }

    const previewUrl = URL.createObjectURL(blob);
    return {
      id: createImageId(),
      mimeType: "image/jpeg",
      blob,
      previewUrl,
      originalKb,
      compressedKb: Math.max(1, Math.round(blob.size / 1024)),
    };
  } catch (error) {
    if (isMemoryFailure(error)) {
      throw new Error(
        "This photo is too large for this browser. Close other tabs and try again."
      );
    }
    throw error;
  } finally {
    decoded?.close();
    if (canvas) {
      // Release the canvas backing store right away.
      canvas.width = 0;
      canvas.height = 0;
    }
  }
}

/** Reads a compressed Blob as raw base64, only when an API still needs JSON. */
export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      const comma = result.indexOf(",");
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () =>
      reject(new Error("Could not read the compressed image."));
    reader.readAsDataURL(blob);
  });
}

/** Frees the preview object URL. Safe to call more than once. */
export function releaseImagePreview(
  image: { previewUrl?: string } | null | undefined
): void {
  if (!image?.previewUrl) return;
  try {
    URL.revokeObjectURL(image.previewUrl);
  } catch {
    // Ignore revoke errors for already released URLs.
  }
}
