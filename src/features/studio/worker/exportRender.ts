import { downsampleFrame } from "@/core/pipeline/downsample";
import { runEffectPipeline } from "@/core/pipeline/effects";
import { createRendererCache } from "@/core/renderers/cache";
import type { AsciiSettings, RendererInstance, Size } from "@/shared/types";

import type { StudioFrame } from "./protocol";

const scratch = new OffscreenCanvas(1, 1);

export interface PreviewGrid {
  cols: number;
  rows: number;
}

/**
 * Renders export frames into their own canvas and renderer cache, so the
 * preview frame is never disturbed by an export.
 */
export class ExportRenderer {
  private canvas: OffscreenCanvas | null = null;
  private ctx: OffscreenCanvasRenderingContext2D | null = null;
  private outputSize: Size | null = null;
  private getRenderer:
    | ((mode: AsciiSettings["renderMode"]) => RendererInstance)
    | null = null;

  render(
    frame: StudioFrame,
    time: number,
    settings: AsciiSettings,
    outputSize: Size,
    grid: PreviewGrid | null
  ): ImageBitmap {
    if (
      !this.canvas ||
      this.outputSize?.width !== outputSize.width ||
      this.outputSize?.height !== outputSize.height
    ) {
      this.canvas = new OffscreenCanvas(outputSize.width, outputSize.height);
      this.ctx = this.canvas.getContext("2d", { alpha: false });
      this.getRenderer = createRendererCache(this.canvas);
      this.outputSize = outputSize;
    }
    if (!this.ctx || !this.getRenderer) {
      throw new Error("Could not create the export canvas");
    }

    const previewCell = settings.fontSize || 10;

    const cols =
      grid?.cols ?? Math.max(1, Math.floor(outputSize.width / previewCell));
    const rows =
      grid?.rows ?? Math.max(1, Math.floor(outputSize.height / previewCell));
    const cellSize = outputSize.width / cols;
    const effectScale = cellSize / previewCell;

    const imageData = downsampleFrame(frame, cols, rows, scratch);
    if (!imageData) throw new Error("The frame could not be sampled");

    const options = {
      temporalStable: true,
      frameIndex: Math.round(time * 24),
      effectScale,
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
