import { downsampleFrame } from "@/core/pipeline/downsample";
import { runEffectPipeline } from "@/core/pipeline/effects";
import type { AsciiSettings, RendererInstance, Size } from "@/shared/types";

import { getCellGrid } from "./grid";
import type { StudioFrame } from "./protocol";
import { createRendererCache } from "./rendererCache";

const scratch = new OffscreenCanvas(1, 1);

/**
 * Renders export frames into their own canvas and renderer cache, so the
 * preview frame is never disturbed by an export.
 */
export class ExportRenderer {
  private canvas: OffscreenCanvas | null = null;
  private ctx: OffscreenCanvasRenderingContext2D | null = null;
  private getRenderer:
    | ((mode: AsciiSettings["renderMode"]) => RendererInstance)
    | null = null;

  render(
    frame: StudioFrame,
    size: Size,
    time: number,
    settings: AsciiSettings,
    outputSize: Size
  ): ImageBitmap {
    if (
      !this.canvas ||
      this.canvas.width !== outputSize.width ||
      this.canvas.height !== outputSize.height
    ) {
      this.canvas = new OffscreenCanvas(outputSize.width, outputSize.height);
      this.ctx = this.canvas.getContext("2d", { alpha: false });
      this.getRenderer = createRendererCache(this.canvas);
    }
    if (!this.ctx || !this.getRenderer) {
      throw new Error("Could not create the export canvas");
    }

    const cellSize = settings.fontSize || 10;
    const { srcW, srcH } = getCellGrid(size, outputSize, cellSize);
    const imageData = downsampleFrame(frame, srcW, srcH, scratch);
    if (!imageData) throw new Error("The frame could not be sampled");

    const options = {
      temporalStable: true,
      frameIndex: Math.round(time * 24),
    };

    this.getRenderer(settings.renderMode).render(
      imageData,
      this.ctx,
      settings,
      cellSize,
      options
    );
    runEffectPipeline(this.canvas, this.ctx, settings, options);

    return this.canvas.transferToImageBitmap();
  }
}
