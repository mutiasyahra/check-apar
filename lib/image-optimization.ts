const MAX_STORAGE_DIMENSION = 1200;
const STORAGE_JPEG_QUALITY = 0.75;
const MAX_AI_DIMENSION = 256;
const AI_JPEG_QUALITY = 0.4;

export async function resizeImage(
  source: string,
  maxDimension: number,
  quality: number,
): Promise<string> {
  const image = new Image();
  image.src = source;
  await image.decode();

  const naturalMax = Math.max(image.naturalWidth, image.naturalHeight);
  const scale = Math.min(1, maxDimension / Math.max(1, naturalMax));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));

  const context = canvas.getContext("2d");
  if (!context) throw new Error("Foto tidak dapat dioptimalkan.");
  context.drawImage(image, 0, 0, canvas.width, canvas.height);

  const optimized = canvas.toDataURL("image/jpeg", quality);
  if (optimized === "data:,") throw new Error("Foto tidak dapat dioptimalkan.");
  return optimized;
}

/**
 * Optimizes image for permanent storage and Drive inspection records.
 * Balanced for high clarity and fast upload (~100-150KB).
 */
export async function optimizeImageForVision(source: string): Promise<string> {
  return resizeImage(source, MAX_STORAGE_DIMENSION, STORAGE_JPEG_QUALITY);
}

/**
 * Creates an ultra-lightweight thumbnail for rapid AI detection (~20-35KB).
 * Transmits in milliseconds over cellular networks for instant APAR verification.
 */
export async function createFastAiThumbnail(source: string): Promise<string> {
  return resizeImage(source, MAX_AI_DIMENSION, AI_JPEG_QUALITY);
}
