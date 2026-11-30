import { downsampleFrame } from "@/core/pipeline/downsample";
import { runEffectPipeline } from "@/core/pipeline/effects";
import type {
  AsciiSettings,
  RenderOptions,
  RendererInstance,
  Size,
} from "@/shared/types";

import { getCellGrid } from "./grid";
import type { StudioFrame } from "./protocol";

const scratch = new OffscreenCanvas(1, 1);

interface PreviewOptions {
  canvas: OffscreenCanvas;
  ctx: OffscreenCanvasRenderingContext2D;
  renderer: RendererInstance;
  frame: StudioFrame;
  sourceSize: Size;
  targetSize: Size;
  settings: AsciiSettings;
  isVideo: boolean;
  frameIndex: number;
}

export function renderPreview(
  options: PreviewOptions
): { cols: number; rows: number } | null {
  const { canvas, ctx, renderer, frame, sourceSize, targetSize, settings } =
    options;
  if (targetSize.width <= 0 || targetSize.height <= 0) return null;

  const cellSize = settings.fontSize || 10;
  const { srcW, srcH } = getCellGrid(sourceSize, targetSize, cellSize);
  const imageData = downsampleFrame(frame, srcW, srcH, scratch);
  if (!imageData) return null;

  const renderOptions: RenderOptions | undefined = options.isVideo
    ? { temporalStable: true, frameIndex: options.frameIndex }
    : undefined;

  renderer.render(imageData, ctx, settings, cellSize, renderOptions);
  runEffectPipeline(canvas, ctx, settings, renderOptions);

  return { cols: srcW, rows: srcH };
}
