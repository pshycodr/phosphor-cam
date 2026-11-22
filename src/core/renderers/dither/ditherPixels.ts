import type { AsciiSettings, RenderOptions } from "@/shared/types";
import { adjustColor, getLuminance } from "@/shared/utils/asciiUtils";
import {
  ensureFloat,
  ensureUint8,
  floydSteinbergDither,
  hexToRgb,
  orderedDither,
} from "@/shared/utils/ditherUtils";

const floats = () => new Float32Array(0) as Float32Array<ArrayBuffer>;
const bytes = () => new Uint8Array(0) as Uint8Array<ArrayBuffer>;

/**
 * Quantizes one downsampled frame into an RGBA buffer. Photos use
 * Floyd-Steinberg; video swaps in an ordered pattern so it does not shimmer.
 */
export function createDitherPixels() {
  // Reusable buffers to avoid per-frame allocations.
  let lumBuffer = floats();
  let rBuffer = floats();
  let gBuffer = floats();
  let bBuffer = floats();
  let lumOut = bytes();
  let rOut = bytes();
  let gOut = bytes();
  let bOut = bytes();
  let imageData: ImageData | null = null;
  let imageDataW = 0;
  let imageDataH = 0;

  return (
    ctx: { createImageData: (w: number, h: number) => ImageData },
    imageDataIn: ImageData,
    settings: AsciiSettings,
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
      for (let i = 0, p = 0; i < cellCount; i++, p += 4) {
        out[p] = invert ? 255 - rOut[i] : rOut[i];
        out[p + 1] = invert ? 255 - gOut[i] : gOut[i];
        out[p + 2] = invert ? 255 - bOut[i] : bOut[i];
        out[p + 3] = 255;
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
      const { foreground, background } = settings.color;
      const [fr, fg, fb] = hexToRgb(invert ? background : foreground);
      const [br, bg, bb] = hexToRgb(invert ? foreground : background);

      for (let i = 0, p = 0; i < cellCount; i++, p += 4) {
        const on = lumOut[i] === 255;
        out[p] = on ? fr : br;
        out[p + 1] = on ? fg : bg;
        out[p + 2] = on ? fb : bb;
        out[p + 3] = 255;
      }
    }

    return imageData;
  };
}
