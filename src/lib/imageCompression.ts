export const CONDITION_IMAGE_MAX_DIMENSION = 1600;
export const CONDITION_IMAGE_QUALITY = 0.8;
export const CONDITION_IMAGE_MAX_BYTES = 5 * 1024 * 1024; // 5 MB

export const SUPPORTED_CONDITION_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export const UNSUPPORTED_IMAGE_MESSAGE =
  'Only JPEG, PNG, or WebP images are supported. Please take a photo with the camera or choose a compatible image.';

export const HEIC_UNSUPPORTED_MESSAGE =
  'HEIC/HEIF photos are not supported yet. Please take a photo with the camera or upload a JPEG, PNG, or WebP file.';

export interface CompressedImageResult {
  file: File;
  mimeType: 'image/webp' | 'image/jpeg';
  width: number;
  height: number;
  originalBytes: number;
  compressedBytes: number;
}

export function isHeicOrHeifFile(file: Pick<File, 'type' | 'name'>): boolean {
  const mime = (file.type || '').toLowerCase();
  const name = (file.name || '').toLowerCase();
  return (
    mime.includes('heic') ||
    mime.includes('heif') ||
    name.endsWith('.heic') ||
    name.endsWith('.heif')
  );
}

export function validateConditionImageFile(file: Pick<File, 'type' | 'name' | 'size'>): {
  valid: boolean;
  error?: string;
} {
  if (isHeicOrHeifFile(file)) {
    return { valid: false, error: HEIC_UNSUPPORTED_MESSAGE };
  }
  const mime = (file.type || '').toLowerCase();
  if (!SUPPORTED_CONDITION_MIMES.has(mime)) {
    return { valid: false, error: UNSUPPORTED_IMAGE_MESSAGE };
  }
  if (file.size <= 0) {
    return { valid: false, error: 'Selected image file appears empty.' };
  }
  return { valid: true };
}

export function computeTargetDimensions(
  srcWidth: number,
  srcHeight: number,
  maxDimension = CONDITION_IMAGE_MAX_DIMENSION,
): { width: number; height: number } {
  const w = Math.max(1, Math.round(srcWidth));
  const h = Math.max(1, Math.round(srcHeight));
  const largest = Math.max(w, h);
  if (largest <= maxDimension) {
    return { width: w, height: h };
  }
  const scale = maxDimension / largest;
  return {
    width: Math.max(1, Math.round(w * scale)),
    height: Math.max(1, Math.round(h * scale)),
  };
}

function replaceExtension(name: string, ext: string): string {
  const base = name.replace(/\.[^.]+$/, '') || 'condition-photo';
  const safe = base.toLowerCase().replace(/[^a-z0-9\-_]/g, '-').slice(-48);
  return `${safe}.${ext}`;
}

async function decodeImageSource(
  file: File,
): Promise<{ source: CanvasImageSource; width: number; height: number; cleanup: () => void }> {
  // Prefer createImageBitmap with imageOrientation: 'from-image' so EXIF rotation is applied
  // accurately before drawing to canvas (which naturally strips all EXIF/GPS metadata).
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fall through to HTMLImageElement decoding
    }
  }

  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({
        source: img,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        cleanup: () => URL.revokeObjectURL(objectUrl),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error(UNSUPPORTED_IMAGE_MESSAGE));
    };
    img.src = objectUrl;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

/**
 * Compresses a condition photo client-side using Canvas:
 * - Applies EXIF orientation before draw
 * - Strips all EXIF / GPS / location metadata via canvas re-encode
 * - Resizes longest edge to 1600px
 * - Prefers WebP, falls back to JPEG when WebP encoding is unavailable
 */
export async function compressConditionImage(
  file: File,
  options?: { maxDimension?: number; quality?: number },
): Promise<CompressedImageResult> {
  const check = validateConditionImageFile(file);
  if (!check.valid) {
    throw new Error(check.error || UNSUPPORTED_IMAGE_MESSAGE);
  }

  const maxDimension = options?.maxDimension ?? CONDITION_IMAGE_MAX_DIMENSION;
  const quality = options?.quality ?? CONDITION_IMAGE_QUALITY;

  const decoded = await decodeImageSource(file);
  try {
    const { width, height } = computeTargetDimensions(decoded.width, decoded.height, maxDimension);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Image compression is not available in this browser.');
    }

    // Paint image onto fresh canvas -> drops all EXIF/GPS/camera metadata
    ctx.drawImage(decoded.source, 0, 0, width, height);

    let blob = await canvasToBlob(canvas, 'image/webp', quality);
    let outMime: 'image/webp' | 'image/jpeg' = 'image/webp';
    let ext = 'webp';

    if (!blob || blob.type !== 'image/webp') {
      blob = await canvasToBlob(canvas, 'image/jpeg', quality);
      outMime = 'image/jpeg';
      ext = 'jpg';
    }

    if (!blob || blob.size === 0) {
      throw new Error('Failed to compress image. Please try another photo.');
    }

    // If still above 5 MB, retry at lower quality
    if (blob.size > CONDITION_IMAGE_MAX_BYTES) {
      const tighter = await canvasToBlob(canvas, outMime, 0.6);
      if (tighter && tighter.size > 0 && tighter.size <= CONDITION_IMAGE_MAX_BYTES) {
        blob = tighter;
      } else {
        throw new Error('Compressed photo is still larger than 5 MB. Please try a smaller image.');
      }
    }

    const compressedFile = new File([blob], replaceExtension(file.name, ext), {
      type: outMime,
      lastModified: Date.now(),
    });

    return {
      file: compressedFile,
      mimeType: outMime,
      width,
      height,
      originalBytes: file.size,
      compressedBytes: compressedFile.size,
    };
  } finally {
    decoded.cleanup();
  }
}
