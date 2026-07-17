export const MEDIA_LIMITS = {
  MAX_FILE_SIZE_BYTES: 3 * 1024 * 1024, // 3MB — generous for an email-safe image, small enough to keep DB storage sane
  ALLOWED_MIME_TYPES: ["image/jpeg", "image/png", "image/gif", "image/webp"],
} as const;

export function validateImageBeforeUpload(file: File): string | null {
  if (file.size > MEDIA_LIMITS.MAX_FILE_SIZE_BYTES) {
    return `Image is too large — the limit is ${MEDIA_LIMITS.MAX_FILE_SIZE_BYTES / 1024 / 1024}MB.`;
  }
  if (!MEDIA_LIMITS.ALLOWED_MIME_TYPES.includes(file.type as (typeof MEDIA_LIMITS.ALLOWED_MIME_TYPES)[number])) {
    return "Unsupported file type. Upload a JPEG, PNG, GIF, or WebP image.";
  }
  return null;
}
