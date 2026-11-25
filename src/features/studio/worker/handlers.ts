import { createRendererCache } from "@/core/renderers/cache";

import { handleFrameOutput } from "./frameOutputs";
import { renderPreview } from "./previewRender";
import type { FromStudioWorker, ToStudioWorker } from "./protocol";
import type { WorkerState } from "./state";

type PostMessage = (msg: FromStudioWorker, transfer: Transferable[]) => void;

const post = (msg: FromStudioWorker, transfer: Transferable[] = []) =>
  (self.postMessage as unknown as PostMessage)(msg, transfer);

function releaseSource(state: WorkerState) {
  if (!state.sourceFrame) return;
  try {
    state.sourceFrame.close();
  } catch {
    // A frame may already be closed by its producer; nothing to do.
  }
  state.sourceFrame = null;
}

function renderPreviewNow(state: WorkerState) {
  const { canvas, ctx, settings, sourceFrame, getRenderer } = state;
  if (!canvas || !ctx || !settings || !sourceFrame || !getRenderer) return;

  const grid = renderPreview({
    canvas,
    ctx,
    renderer: getRenderer(settings.renderMode),
    frame: sourceFrame,
    sourceSize: state.sourceSize,
    targetSize: state.targetSize,
    settings,
    isVideo: state.isVideo,
    frameIndex: state.lastFrameIndex,
  });

  if (grid) state.previewGrid = grid;
}

export async function handleMessage(msg: ToStudioWorker, state: WorkerState) {
  switch (msg.type) {
    case "init": {
      state.canvas = msg.canvas;
      state.ctx = msg.canvas.getContext("2d", { alpha: false });
      if (!state.ctx) {
        post({
          type: "error",
          message: "Failed to get 2d context for OffscreenCanvas",
        });
        return;
      }
      state.getRenderer = createRendererCache(msg.canvas);
      state.targetSize = {
        width: msg.canvas.width,
        height: msg.canvas.height,
      };
      post({ type: "ready" });
      break;
    }

    case "setImage": {
      releaseSource(state);
      state.sourceFrame = msg.bitmap;
      state.sourceSize = {
        width: msg.bitmap.width,
        height: msg.bitmap.height,
      };
      state.isVideo = false;
      state.lastFrameIndex = 0;
      renderPreviewNow(state);
      break;
    }

    case "setFrame": {
      releaseSource(state);
      state.sourceFrame = msg.frame;
      state.sourceSize = { width: msg.width, height: msg.height };
      state.isVideo = true;
      state.lastFrameIndex = Math.round(msg.time * 24);
      renderPreviewNow(state);
      post({ type: "frameRendered", id: msg.id });
      break;
    }

    case "settings": {
      state.settings = msg.settings;
      renderPreviewNow(state);
      break;
    }

    case "resize": {
      state.targetSize = { width: msg.width, height: msg.height };
      renderPreviewNow(state);
      break;
    }

    case "render": {
      renderPreviewNow(state);
      break;
    }

    case "renderFrame": {
      try {
        const bitmap = state.exportRenderer.render(
          msg.frame,
          msg.time,
          msg.settings,
          msg.outputSize,
          state.previewGrid
        );
        try {
          post({ type: "frameBitmap", id: msg.id, bitmap }, [bitmap]);
        } catch (err) {
          bitmap.close();
          throw err;
        }
      } finally {
        try {
          msg.frame.close();
        } catch {
          // Already closed by the caller.
        }
      }
      break;
    }

    case "getAscii":
    case "capture": {
      post(
        await handleFrameOutput(msg, {
          settings: state.settings,
          frame: state.sourceFrame,
          getRenderer: state.getRenderer,
        })
      );
      break;
    }
  }
}
