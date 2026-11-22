import type { AsciiSettings, Size } from "@/shared/types";

import {
  requestAscii,
  requestCapture,
  sendPreviewFrame,
  sendRenderFrame,
  type RequestContext,
} from "./controllerRequests";
import { PendingRequests, PendingSignals } from "./pending";
import type { FromStudioWorker, StudioFrame, ToStudioWorker } from "./protocol";
import { routeWorkerMessage, type ControllerQueues } from "./routeMessage";

export class StudioWorkerController {
  private worker: Worker;
  private ready = false;
  private destroyed = false;
  private nextId = 1;
  private onRendered?: () => void;
  private queues: ControllerQueues = {
    ascii: new PendingRequests<string>(),
    capture: new PendingRequests<Blob | null>(),
    frames: new PendingSignals(),
    bitmaps: new PendingRequests<ImageBitmap>(),
  };

  constructor(
    canvas: HTMLCanvasElement,
    options: { onRendered?: () => void } = {}
  ) {
    if (typeof canvas.transferControlToOffscreen !== "function") {
      throw new Error(
        "OffscreenCanvas is not supported in this browser/environment."
      );
    }
    this.onRendered = options.onRendered;

    this.worker = new Worker(new URL("./studio.worker.ts", import.meta.url), {
      type: "module",
    });

    this.worker.onmessage = (e: MessageEvent<FromStudioWorker>) =>
      this.onMessage(e.data);
    this.worker.onerror = (err) =>
      console.error("[StudioWorkerController] Worker error:", err);

    const offscreen = canvas.transferControlToOffscreen();
    this.send({ type: "init", canvas: offscreen }, [offscreen]);
  }

  private send(msg: ToStudioWorker, transfer: Transferable[] = []) {
    if (this.destroyed) return;
    this.worker.postMessage(msg, transfer);
  }

  private onMessage(msg: FromStudioWorker) {
    routeWorkerMessage(msg, this.queues, {
      onReady: () => {
        this.ready = true;
      },
      onRendered: this.onRendered,
    });
  }

  private context(): RequestContext {
    return {
      destroyed: this.destroyed,
      queues: this.queues,
      nextId: () => this.nextId++,
      send: (msg, transfer) => this.send(msg, transfer),
    };
  }

  isReady() {
    return this.ready;
  }

  async setImage(bitmap: ImageBitmap) {
    if (this.destroyed) return bitmap.close();
    this.send({ type: "setImage", bitmap }, [bitmap]);
  }

  setFrame(
    frame: StudioFrame,
    width: number,
    height: number,
    time: number
  ): Promise<void> {
    return sendPreviewFrame(this.context(), frame, width, height, time);
  }

  renderVideoFrame(
    frame: StudioFrame,
    width: number,
    height: number,
    time: number,
    settings: AsciiSettings,
    outputSize: Size
  ): Promise<ImageBitmap> {
    return sendRenderFrame(
      this.context(),
      frame,
      width,
      height,
      time,
      settings,
      outputSize
    );
  }

  setSettings(settings: AsciiSettings) {
    this.send({
      type: "settings",
      settings: JSON.parse(JSON.stringify(settings)),
    });
  }

  resize(width: number, height: number) {
    this.send({ type: "resize", width, height });
  }

  capture(outputSize: Size): Promise<Blob> {
    return requestCapture(this.context(), outputSize);
  }

  getAsciiText(): Promise<string> {
    return requestAscii(this.context());
  }

  destroy() {
    this.destroyed = true;
    const err = new Error("Worker destroyed");
    this.queues.ascii.rejectAll(err);
    this.queues.capture.rejectAll(err);
    this.queues.bitmaps.rejectAll(err);
    this.queues.frames.resolveAll();
    this.worker.terminate();
  }
}
