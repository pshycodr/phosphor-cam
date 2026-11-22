import { runEffectPipeline } from "@/core/pipeline/effects";
import type { AsciiSettings, Size } from "@/shared/types";
import { adjustColor, getLuminance } from "@/shared/utils/asciiUtils";
import {
  floydSteinbergDither,
  getRgbString,
  packRgb,
} from "@/shared/utils/ditherUtils";

export async function captureDither(
  frame: CanvasImageSource,
  settings: AsciiSettings,
  outputSize: Size
): Promise<Blob> {
  const scaleFactor = settings.captureScale;
  const blockSize = settings.fontSize;
  const codec = settings.captureCodec;

  const gridW = Math.floor(outputSize.width / blockSize);
  const gridH = Math.floor(outputSize.height / blockSize);
  if (gridW <= 0 || gridH <= 0) {
    throw new Error("Invalid capture dimensions");
  }

  const imageSpecs = {
    width: outputSize.width * scaleFactor,
    height: outputSize.height * scaleFactor,
    blockSize: blockSize * scaleFactor,
  };

  const outCanvas = new OffscreenCanvas(imageSpecs.width, imageSpecs.height);
  const outCtx = outCanvas.getContext("2d", { alpha: false });
  if (!outCtx) throw new Error("Canvas initialization failed");

  const analysisCanvas = new OffscreenCanvas(gridW, gridH);
  const analysisCtx = analysisCanvas.getContext("2d", {
    willReadFrequently: true,
  });
  if (!analysisCtx) throw new Error("Canvas initialization failed");

  analysisCtx.drawImage(frame, 0, 0, gridW, gridH);
  const pixels = analysisCtx.getImageData(0, 0, gridW, gridH).data;

  const { foreground, background } = settings.color;
  const bgColor = settings.invert ? foreground : background;
  const fgColor = settings.invert ? background : foreground;

  outCtx.fillStyle = bgColor;
  outCtx.fillRect(0, 0, imageSpecs.width, imageSpecs.height);

  const cellCount = gridW * gridH;
  const bs = imageSpecs.blockSize;

  if (settings.colorMode) {
    const rBuf = new Float32Array(cellCount);
    const gBuf = new Float32Array(cellCount);
    const bBuf = new Float32Array(cellCount);

    for (let i = 0; i < cellCount; i++) {
      rBuf[i] = adjustColor(
        pixels[i * 4],
        settings.contrast,
        settings.brightness
      );
      gBuf[i] = adjustColor(
        pixels[i * 4 + 1],
        settings.contrast,
        settings.brightness
      );
      bBuf[i] = adjustColor(
        pixels[i * 4 + 2],
        settings.contrast,
        settings.brightness
      );
    }

    const rO = new Uint8Array(cellCount);
    const gO = new Uint8Array(cellCount);
    const bO = new Uint8Array(cellCount);
    floydSteinbergDither(rBuf, gridW, gridH, rO);
    floydSteinbergDither(gBuf, gridW, gridH, gO);
    floydSteinbergDither(bBuf, gridW, gridH, bO);

    // colorMode draws true per-pixel colors.
    for (let i = 0; i < cellCount; i++) {
      const xPos = (i % gridW) * bs;
      const yPos = Math.floor(i / gridW) * bs;
      let r = rO[i];
      let g = gO[i];
      let b = bO[i];
      if (settings.invert) {
        r = 255 - r;
        g = 255 - g;
        b = 255 - b;
      }
      outCtx.fillStyle = getRgbString(packRgb(r, g, b));
      outCtx.fillRect(xPos, yPos, bs, bs);
    }
  } else {
    const lumBuf = new Float32Array(cellCount);
    for (let i = 0; i < cellCount; i++) {
      const l = getLuminance(
        pixels[i * 4],
        pixels[i * 4 + 1],
        pixels[i * 4 + 2]
      );
      lumBuf[i] = adjustColor(l, settings.contrast, settings.brightness);
    }

    const out = new Uint8Array(cellCount);
    floydSteinbergDither(lumBuf, gridW, gridH, out);

    // Palette-driven monochrome blocks.
    for (let i = 0; i < cellCount; i++) {
      const xPos = (i % gridW) * bs;
      const yPos = Math.floor(i / gridW) * bs;
      const on = out[i] === 255;
      outCtx.fillStyle = on ? fgColor : bgColor;
      outCtx.fillRect(xPos, yPos, bs, bs);
    }
  }

  runEffectPipeline(outCanvas, outCtx, settings);

  return outCanvas.convertToBlob({ type: `image/${codec}` });
}
