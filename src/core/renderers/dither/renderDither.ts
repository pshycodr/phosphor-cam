import type {
  AnyCanvas,
  AsciiSettings,
  Ctx2D,
  RenderOptions,
} from "@/shared/types";

import { createDitherPixels } from "./ditherPixels";

/**
 * Floyd-Steinberg error-diffusion dithering, with an ordered variant for video
 * so the pattern stays stable from frame to frame.
 */
export function createDitherRender() {
  const ditherPixels = createDitherPixels();
  const scratch = new OffscreenCanvas(1, 1);
  const scratchCtx = scratch.getContext("2d", { alpha: false });

  return (
    canvas: AnyCanvas,
    imageDataIn: ImageData,
    ctx: Ctx2D,
    settings: AsciiSettings,
    cellSize: number,
    options?: RenderOptions
  ) => {
    const { width: srcW, height: srcH } = imageDataIn;
    const outW = srcW * cellSize;
    const outH = srcH * cellSize;

    if (canvas.width !== outW || canvas.height !== outH) {
      canvas.width = outW;
      canvas.height = outH;
    }

    const imageData = ditherPixels(ctx, imageDataIn, settings, options);

    // Blit the low-res ImageData to a scratch canvas, then scale up because
    // putImageData ignores transforms.
    if (scratch.width !== srcW || scratch.height !== srcH) {
      scratch.width = srcW;
      scratch.height = srcH;
    }
    if (!scratchCtx) return;
    scratchCtx.putImageData(imageData, 0, 0);

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(scratch, 0, 0, srcW, srcH, 0, 0, outW, outH);
    ctx.imageSmoothingEnabled = true;
  };
}
