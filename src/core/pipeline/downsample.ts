export function downsampleFrame(
  frame: CanvasImageSource,
  targetWidth: number,
  targetHeight: number,
  scratch: OffscreenCanvas,
  mirrored = false
): ImageData | null {
  if (targetWidth <= 0 || targetHeight <= 0) return null;

  if (scratch.width !== targetWidth || scratch.height !== targetHeight) {
    scratch.width = targetWidth;
    scratch.height = targetHeight;
  }

  const ctx = scratch.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;

  try {
    ctx.setTransform(mirrored ? -1 : 1, 0, 0, 1, mirrored ? targetWidth : 0, 0);
    ctx.drawImage(frame, 0, 0, targetWidth, targetHeight);
  } catch {
    return null;
  } finally {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  return ctx.getImageData(0, 0, targetWidth, targetHeight);
}
