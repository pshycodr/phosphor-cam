import type {
  AnyCanvas,
  AsciiSettings,
  Ctx2D,
  RenderOptions,
} from "@/shared/types";
import { adjustColor, getLuminance } from "@/shared/utils/asciiUtils";
import {
  ensureFloat,
  ensureUint8,
  floydSteinbergDither,
  hexToRgb,
  orderedDither,
} from "@/shared/utils/ditherUtils";

/**
 * Floyd-Steinberg error-diffusion dithering, with an ordered variant for video
 * so the pattern stays stable from frame to frame.
 */
export function createDitherRender() {
  // Reusable buffers to avoid per-frame allocations.
  let lumBuffer = new Float32Array(0) as Float32Array<ArrayBuffer>;
  let rBuffer = new Float32Array(0) as Float32Array<ArrayBuffer>;
  let gBuffer = new Float32Array(0) as Float32Array<ArrayBuffer>;
  let bBuffer = new Float32Array(0) as Float32Array<ArrayBuffer>;

  let lumOut = new Uint8Array(0) as Uint8Array<ArrayBuffer>;
  let rOut = new Uint8Array(0) as Uint8Array<ArrayBuffer>;
  let gOut = new Uint8Array(0) as Uint8Array<ArrayBuffer>;
  let bOut = new Uint8Array(0) as Uint8Array<ArrayBuffer>;

  let imageData: ImageData | null = null;
  let imageDataW = 0;
  let imageDataH = 0;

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
    const { width: srcW, height: srcH, data: pixels } = imageDataIn;
    const cellCount = srcW * srcH;
    const dither = options?.temporalStable
      ? orderedDither
      : floydSteinbergDither;

    const {
      contrast,
      brightness: brightnessOffset,
      colorMode,
      invert,
    } = settings;

    const { foreground, background } = settings.color;
    const bgColor = invert ? foreground : background;
    const fgColor = invert ? background : foreground;

    const outW = srcW * cellSize;
    const outH = srcH * cellSize;
    if (canvas.width !== outW || canvas.height !== outH) {
      canvas.width = outW;
      canvas.height = outH;
    }

    if (!imageData || imageDataW !== srcW || imageDataH !== srcH) {
      imageData = ctx.createImageData(srcW, srcH);
      imageDataW = srcW;
      imageDataH = srcH;
    }
    const out = imageData.data; // Uint8ClampedArray, RGBA

    if (colorMode) {
      rBuffer = ensureFloat(rBuffer, cellCount);
      gBuffer = ensureFloat(gBuffer, cellCount);
      bBuffer = ensureFloat(bBuffer, cellCount);
      rOut = ensureUint8(rOut, cellCount);
      gOut = ensureUint8(gOut, cellCount);
      bOut = ensureUint8(bOut, cellCount);

      for (let i = 0, p = 0; i < cellCount; i++, p += 4) {
        rBuffer[i] = adjustColor(pixels[p], contrast, brightnessOffset);
        gBuffer[i] = adjustColor(pixels[p + 1], contrast, brightnessOffset);
        bBuffer[i] = adjustColor(pixels[p + 2], contrast, brightnessOffset);
      }

      dither(rBuffer, srcW, srcH, rOut);
      dither(gBuffer, srcW, srcH, gOut);
      dither(bBuffer, srcW, srcH, bOut);

      // colorMode draws the true per-pixel dithered RGB. `invert` still
      // applies as a 0/255 flip so the semantics match the mono branch.
      if (invert) {
        for (let i = 0, p = 0; i < cellCount; i++, p += 4) {
          out[p] = 255 - rOut[i];
          out[p + 1] = 255 - gOut[i];
          out[p + 2] = 255 - bOut[i];
          out[p + 3] = 255;
        }
      } else {
        for (let i = 0, p = 0; i < cellCount; i++, p += 4) {
          out[p] = rOut[i];
          out[p + 1] = gOut[i];
          out[p + 2] = bOut[i];
          out[p + 3] = 255;
        }
      }
    } else {
      lumBuffer = ensureFloat(lumBuffer, cellCount);
      lumOut = ensureUint8(lumOut, cellCount);

      for (let i = 0, p = 0; i < cellCount; i++, p += 4) {
        const l = getLuminance(pixels[p], pixels[p + 1], pixels[p + 2]);
        lumBuffer[i] = adjustColor(l, contrast, brightnessOffset);
      }

      dither(lumBuffer, srcW, srcH, lumOut);

      // Palette-driven monochrome output.
      const [fr, fg, fb] = hexToRgb(fgColor);
      const [br, bg, bb] = hexToRgb(bgColor);

      for (let i = 0, p = 0; i < cellCount; i++, p += 4) {
        const on = lumOut[i] === 255;
        out[p] = on ? fr : br;
        out[p + 1] = on ? fg : bg;
        out[p + 2] = on ? fb : bb;
        out[p + 3] = 255;
      }
    }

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
