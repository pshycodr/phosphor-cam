import { downsampleFrame } from "@/core/pipeline/downsample";
import { runEffectPipeline } from "@/core/pipeline/effects";
import { createRendererCache } from "@/core/renderers/cache";
import type {
  AsciiSettings,
  RendererInstance,
  RenderMode,
} from "@/shared/types";

export type ToRecordWorker =
  | {
      type: "init";
      width: number;
      height: number;
      settings: AsciiSettings;
      port: MessagePort;
    }
  | { type: "settings"; settings: AsciiSettings }
  | { type: "frame"; bitmap: ImageBitmap; cols: number; mirrored: boolean };

export type FromRecordWorker = { type: "frame"; bitmap: ImageBitmap };

let target: OffscreenCanvas | null = null;
let targetCtx: OffscreenCanvasRenderingContext2D | null = null;
let renderCanvas: OffscreenCanvas | null = null;
let renderCtx: OffscreenCanvasRenderingContext2D | null = null;
let getRenderer: ((mode: RenderMode) => RendererInstance) | null = null;
let settings: AsciiSettings | null = null;
let port: MessagePort | null = null;

const scratch = new OffscreenCanvas(1, 1);

const post = (msg: FromRecordWorker, transfer: Transferable[] = []) =>
  (
    self.postMessage as (
      msg: FromRecordWorker,
      transfer: Transferable[]
    ) => void
  )(msg, transfer);

function draw(bitmap: ImageBitmap, cols: number, mirrored: boolean) {
  if (
    !target ||
    !targetCtx ||
    !renderCanvas ||
    !renderCtx ||
    !getRenderer ||
    !settings ||
    cols <= 0
  ) {
    return;
  }

  const cell = target.width / cols;
  const rows = Math.max(1, Math.floor(target.height / cell));
  const options = { effectScale: cell / (settings.fontSize || 10) };
  const imageData = downsampleFrame(bitmap, cols, rows, scratch, mirrored);
  if (!imageData) return;

  getRenderer(settings.renderMode).render(
    imageData,
    renderCtx,
    settings,
    cell,
    options
  );
  runEffectPipeline(renderCanvas, renderCtx, settings, options);

  const { color, invert } = settings;
  targetCtx.fillStyle = invert ? color.foreground : color.background;
  targetCtx.fillRect(0, 0, target.width, target.height);
  targetCtx.drawImage(renderCanvas, 0, 0, target.width, target.height);

  const frame = target.transferToImageBitmap();
  post({ type: "frame", bitmap: frame }, [frame]);
}

function handle(msg: ToRecordWorker) {
  switch (msg.type) {
    case "init": {
      target = new OffscreenCanvas(msg.width, msg.height);
      targetCtx = target.getContext("2d", { alpha: false });
      renderCanvas = new OffscreenCanvas(msg.width, msg.height);
      renderCtx = renderCanvas.getContext("2d", { alpha: false });
      if (!targetCtx || !renderCtx) return;

      getRenderer = createRendererCache(renderCanvas);
      settings = msg.settings;
      port = msg.port;
      port.onmessage = (event: MessageEvent<ToRecordWorker>) =>
        handle(event.data);
      port.start();
      break;
    }

    case "settings":
      settings = msg.settings;
      break;

    case "frame": {
      try {
        draw(msg.bitmap, msg.cols, msg.mirrored);
      } finally {
        msg.bitmap.close();
        port?.postMessage("ack");
      }
      break;
    }
  }
}

self.onmessage = (event: MessageEvent<ToRecordWorker>) => handle(event.data);
