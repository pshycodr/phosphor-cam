import type { PendingRequests, PendingSignals } from "./pending";
import type { FromStudioWorker } from "./protocol";

export interface ControllerQueues {
  ascii: PendingRequests<string>;
  capture: PendingRequests<Blob | null>;
  frames: PendingSignals;
  bitmaps: PendingRequests<ImageBitmap>;
}

interface RouteHandlers {
  onReady: () => void;
  onRendered?: () => void;
}

export function routeWorkerMessage(
  msg: FromStudioWorker,
  queues: ControllerQueues,
  handlers: RouteHandlers
) {
  switch (msg.type) {
    case "ready":
      handlers.onReady();
      break;
    case "rendered":
      handlers.onRendered?.();
      break;
    case "frameRendered":
      queues.frames.settle(msg.id);
      break;
    case "frameBitmap":
      queues.bitmaps.settle(msg.id, msg.bitmap);
      break;
    case "ascii":
      queues.ascii.settle(msg.id, msg.text);
      break;
    case "captured":
      queues.capture.settle(msg.id, msg.blob);
      break;
    case "error": {
      console.error("[StudioWorker]", msg.message);
      if (msg.id === undefined) break;
      const err = new Error(msg.message);
      queues.ascii.reject(msg.id, err);
      queues.capture.reject(msg.id, err);
      queues.frames.settle(msg.id);
      queues.bitmaps.reject(msg.id, err);
      break;
    }
  }
}
