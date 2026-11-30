import type { AnyCanvas, Ctx2D, GlowPassOptions } from "@/shared/types";

let prepScratch: OffscreenCanvas | null = null;
let blurScratch: OffscreenCanvas | null = null;

function getPrepScratch(
  w: number,
  h: number
): OffscreenCanvasRenderingContext2D | null {
  if (!prepScratch) prepScratch = new OffscreenCanvas(w, h);
  if (prepScratch.width !== w || prepScratch.height !== h) {
    prepScratch.width = w;
    prepScratch.height = h;
  }
  return prepScratch.getContext("2d");
}

function getBlurScratch(
  w: number,
  h: number
): OffscreenCanvasRenderingContext2D | null {
  if (!blurScratch) blurScratch = new OffscreenCanvas(w, h);
  if (blurScratch.width !== w || blurScratch.height !== h) {
    blurScratch.width = w;
    blurScratch.height = h;
  }
  return blurScratch.getContext("2d");
}

function applyGlowPass(
  canvas: AnyCanvas,
  ctx: Ctx2D,
  {
    blur,
    strength,
    brightness = 1.3,
    contrast,
    downsample = 0.5,
    tint,
    scale = 1,
  }: GlowPassOptions
) {
  const blurRadius = blur * scale;
  const dilate = Math.max(2, Math.min(blur * 0.25, 6)) * scale;
  const dctx = getPrepScratch(canvas.width, canvas.height);
  if (!dctx) return;

  dctx.filter = contrast
    ? `blur(${dilate}px) brightness(${brightness}) contrast(${contrast}%)`
    : `blur(${dilate}px) brightness(${brightness})`;
  dctx.globalCompositeOperation = "source-over";
  dctx.globalAlpha = 1;
  dctx.clearRect(0, 0, canvas.width, canvas.height);
  dctx.drawImage(canvas, 0, 0);

  if (tint) {
    dctx.filter = "none";
    dctx.globalCompositeOperation = "multiply";
    dctx.fillStyle = tint;
    dctx.fillRect(0, 0, canvas.width, canvas.height);
    dctx.globalCompositeOperation = "source-over";
  }

  const w = Math.max(1, Math.round(canvas.width * downsample));
  const h = Math.max(1, Math.round(canvas.height * downsample));
  const sctx = getBlurScratch(w, h);
  if (!sctx) return;

  sctx.filter = "none";
  sctx.globalCompositeOperation = "source-over";
  sctx.globalAlpha = 1;
  sctx.drawImage(prepScratch as OffscreenCanvas, 0, 0, w, h);

  ctx.save();
  ctx.filter = `blur(${blurRadius}px)`;
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = strength;
  ctx.drawImage(
    blurScratch as OffscreenCanvas,
    0,
    0,
    canvas.width,
    canvas.height
  );
  ctx.restore();
}

export function applyGlow(
  canvas: AnyCanvas,
  ctx: Ctx2D,
  intensity = 0.5,
  scale = 1
) {
  applyGlowPass(canvas, ctx, {
    blur: 6,
    strength: 0.25 * intensity,
    brightness: 1.15,
    downsample: 0.6,
    scale,
  });
}

export function applyBloom(
  canvas: AnyCanvas,
  ctx: Ctx2D,
  intensity = 0.6,
  scale = 1
) {
  applyGlowPass(canvas, ctx, {
    blur: 18,
    strength: 0.55 * intensity,
    brightness: 1.6,
    contrast: 220,
    downsample: 0.35,
    scale,
  });
}

/** simulates film halation around highlights. */
export function applyHalation(
  canvas: AnyCanvas,
  ctx: Ctx2D,
  intensity = 0.5,
  scale = 1
) {
  applyGlowPass(canvas, ctx, {
    blur: 24,
    strength: 0.45 * intensity,
    brightness: 1.4,
    contrast: 180,
    downsample: 0.3,
    tint: "rgb(255, 90, 40)",
    scale,
  });
}
