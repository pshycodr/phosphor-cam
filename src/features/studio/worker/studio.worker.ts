import { downsampleFrame } from "@/core/pipeline/downsample";
import { runEffectPipeline } from "@/core/pipeline/effects";
import { RENDERERS } from "@/core/renderers/registry";
import type {
  AsciiSettings,
  RenderOptions,
  RendererInstance,
  RenderMode,
  Size,
} from "@/shared/types";

export type StudioFrame = ImageBitmap | VideoFrame;

export type ToStudioWorker =
  | { type: "init"; canvas: OffscreenCanvas }
  | { type: "setImage"; bitmap: ImageBitmap }
  | {
      type: "setFrame";
      id: number;
      frame: StudioFrame;
      width: number;
      height: number;
      /** Media time in seconds, used to seed frame-stable noise. */
      time: number;
    }
  | { type: "settings"; settings: AsciiSettings }
  | { type: "resize"; width: number; height: number }
  | { type: "render" }
  | { type: "capture"; id: number; outputSize: Size }
  | {
      type: "renderFrame";
      id: number;
      frame: StudioFrame;
      width: number;
      height: number;
      time: number;
      settings: AsciiSettings;
      outputSize: Size;
    }
  | { type: "getAscii"; id: number };

export type FromStudioWorker =
  | { type: "ready" }
  | { type: "rendered" }
  | { type: "frameRendered"; id: number }
  | { type: "frameBitmap"; id: number; bitmap: ImageBitmap }
  | { type: "captured"; id: number; blob: Blob | null }
  | { type: "ascii"; id: number; text: string }
  | { type: "error"; message: string; id?: number };

let canvas: OffscreenCanvas | null = null;
let ctx: OffscreenCanvasRenderingContext2D | null = null;
const scratch = new OffscreenCanvas(1, 1);

let settings: AsciiSettings | null = null;
let sourceFrame: StudioFrame | null = null;
let sourceSize: Size = { width: 0, height: 0 };
let isVideo = false;
let lastFrameIndex = 0;
let targetSize: Size = { width: 0, height: 0 };

const instances = new Map<RenderMode, RendererInstance>();

// Export renders into its own canvas so the preview frame is never disturbed.
let exportCanvas: OffscreenCanvas | null = null;
let exportCtx: OffscreenCanvasRenderingContext2D | null = null;
const exportInstances = new Map<RenderMode, RendererInstance>();

const post = (msg: FromStudioWorker) => self.postMessage(msg);

function getRenderer(mode: RenderMode): RendererInstance {
  let instance = instances.get(mode);
  if (!instance) {
    instance = RENDERERS[mode](canvas!);
    instances.set(mode, instance);
  }
  return instance;
}

function getExportRenderer(mode: RenderMode): RendererInstance {
  let instance = exportInstances.get(mode);
  if (!instance) {
    instance = RENDERERS[mode](exportCanvas!);
    exportInstances.set(mode, instance);
  }
  return instance;
}

function releaseSource() {
  if (!sourceFrame) return;
  try {
    sourceFrame.close();
  } catch {
    // A frame may already be closed by its producer; nothing to do.
  }
  sourceFrame = null;
}

/** Fit the source inside a target box without cropping, then snap to cells. */
function getCellGrid(
  size: Size,
  target: Size,
  cellSize: number
): { srcW: number; srcH: number } {
  const sourceAspect = size.width / size.height;
  const boxAspect = target.width / target.height;

  let fittedW: number;
  let fittedH: number;

  if (boxAspect > sourceAspect) {
    fittedH = target.height;
    fittedW = target.height * sourceAspect;
  } else {
    fittedW = target.width;
    fittedH = target.width / sourceAspect;
  }

  return {
    srcW: Math.max(1, Math.floor(fittedW / cellSize)),
    srcH: Math.max(1, Math.floor(fittedH / cellSize)),
  };
}

function renderPreview() {
  if (!canvas || !ctx || !settings || !sourceFrame) return;
  if (targetSize.width <= 0 || targetSize.height <= 0) return;

  const cellSize = settings.fontSize || 10;
  const { srcW, srcH } = getCellGrid(sourceSize, targetSize, cellSize);

  const imageData = downsampleFrame(sourceFrame, srcW, srcH, scratch);
  if (!imageData) return;

  const options: RenderOptions | undefined = isVideo
    ? { temporalStable: true, frameIndex: lastFrameIndex }
    : undefined;

  const renderer = getRenderer(settings.renderMode);
  renderer.render(imageData, ctx, settings, cellSize, options);
  runEffectPipeline(canvas, ctx, settings, options);

  post({ type: "rendered" });
}

function renderExport(
  frame: StudioFrame,
  size: Size,
  time: number,
  renderSettings: AsciiSettings,
  outputSize: Size
): ImageBitmap {
  if (
    !exportCanvas ||
    exportCanvas.width !== outputSize.width ||
    exportCanvas.height !== outputSize.height
  ) {
    exportCanvas = new OffscreenCanvas(outputSize.width, outputSize.height);
    exportCtx = exportCanvas.getContext("2d", { alpha: false });
    exportInstances.clear();
  }
  if (!exportCtx) throw new Error("Could not create the export canvas");

  const cellSize = renderSettings.fontSize || 10;
  const { srcW, srcH } = getCellGrid(size, outputSize, cellSize);
  const imageData = downsampleFrame(frame, srcW, srcH, scratch);
  if (!imageData) throw new Error("The frame could not be sampled");

  const options: RenderOptions = {
    temporalStable: true,
    frameIndex: Math.round(time * 24),
  };

  const renderer = getExportRenderer(renderSettings.renderMode);
  renderer.render(imageData, exportCtx, renderSettings, cellSize, options);
  runEffectPipeline(exportCanvas, exportCtx, renderSettings, options);

  return exportCanvas.transferToImageBitmap();
}

self.onmessage = async (event: MessageEvent<ToStudioWorker>) => {
  const msg = event.data;

  try {
    switch (msg.type) {
      case "init": {
        canvas = msg.canvas;
        ctx = canvas.getContext("2d", { alpha: false });
        if (!ctx) {
          post({
            type: "error",
            message: "Failed to get 2d context for OffscreenCanvas",
          });
          return;
        }
        targetSize = { width: canvas.width, height: canvas.height };
        post({ type: "ready" });
        break;
      }

      case "setImage": {
        releaseSource();
        sourceFrame = msg.bitmap;
        sourceSize = { width: msg.bitmap.width, height: msg.bitmap.height };
        isVideo = false;
        lastFrameIndex = 0;
        renderPreview();
        break;
      }

      case "setFrame": {
        releaseSource();
        sourceFrame = msg.frame;
        sourceSize = { width: msg.width, height: msg.height };
        isVideo = true;
        lastFrameIndex = Math.round(msg.time * 24);
        renderPreview();
        post({ type: "frameRendered", id: msg.id });
        break;
      }

      case "settings": {
        settings = msg.settings;
        renderPreview();
        break;
      }

      case "resize": {
        targetSize = { width: msg.width, height: msg.height };
        renderPreview();
        break;
      }

      case "render": {
        renderPreview();
        break;
      }

      case "renderFrame": {
        try {
          const bitmap = renderExport(
            msg.frame,
            { width: msg.width, height: msg.height },
            msg.time,
            msg.settings,
            msg.outputSize
          );
          post({ type: "frameBitmap", id: msg.id, bitmap });
        } finally {
          try {
            msg.frame.close();
          } catch {
            // Already closed by the caller.
          }
        }
        break;
      }

      case "getAscii": {
        try {
          if (!settings || !sourceFrame) {
            throw new Error("No image or settings available");
          }
          const text =
            getRenderer(settings.renderMode).getAsciiText?.(
              sourceFrame,
              settings
            ) ?? "";
          post({ type: "ascii", id: msg.id, text });
        } catch (err) {
          post({
            type: "error",
            id: msg.id,
            message: err instanceof Error ? err.message : String(err),
          });
        }
        break;
      }

      case "capture": {
        try {
          if (!settings || !sourceFrame) {
            throw new Error("No image or settings available");
          }
          const renderer = getRenderer(settings.renderMode);
          if (!renderer.captureImage) {
            throw new Error(`Capture not supported for ${settings.renderMode}`);
          }
          const blob = await renderer.captureImage(
            sourceFrame,
            settings,
            msg.outputSize
          );
          post({ type: "captured", id: msg.id, blob });
        } catch (err) {
          post({
            type: "error",
            id: msg.id,
            message: err instanceof Error ? err.message : String(err),
          });
        }
        break;
      }
    }
  } catch (err) {
    post({
      type: "error",
      message: err instanceof Error ? err.message : String(err),
      id: "id" in msg ? msg.id : undefined,
    });
  }
};
