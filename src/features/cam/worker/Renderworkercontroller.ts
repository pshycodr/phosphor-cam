import type { AsciiSettings, Size } from "@/shared/types";

import type {
  FrameCrop,
  FromWorker,
  ProcessingStats,
  ToWorker,
} from "../types";

type Pending<T> = { resolve: (v: T) => void; reject: (e: Error) => void };

export interface ControllerOptions {
  onStats?: (stats: ProcessingStats) => void;
}

/** Crop and scale the video frame in the browser, off the main thread. */
function cropBitmap(frame: FrameCrop): Promise<ImageBitmap> {
  const { source, sx, sy, sw, sh, width, height } = frame;

  return createImageBitmap(source, sx, sy, sw, sh, {
    resizeWidth: width,
    resizeHeight: height,
    resizeQuality: "low",
  }).catch(() => {
    // Engines without crop/resize support fall back to one small canvas.
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not read the camera frame");
    ctx.drawImage(source, sx, sy, sw, sh, 0, 0, width, height);
    return createImageBitmap(canvas);
  });
}

export class RenderWorkerController {
  private worker: Worker;
  private ready = false;
  private busy = false;
  private destroyed = false;
  private nextId = 1;
  private pendingAscii = new Map<number, Pending<string>>();
  private pendingCapture = new Map<number, Pending<Blob | null>>();
  private onStats?: (stats: ProcessingStats) => void;

  constructor(canvas: HTMLCanvasElement, options: ControllerOptions = {}) {
    if (typeof canvas.transferControlToOffscreen !== "function") {
      throw new Error(
        "OffscreenCanvas is not supported in this browser/WebView."
      );
    }
    this.onStats = options.onStats;

    this.worker = new Worker(new URL("./render.worker.ts", import.meta.url), {
      type: "module",
    });
    this.worker.onmessage = (e: MessageEvent<FromWorker>) =>
      this.onMessage(e.data);
    this.worker.onerror = (err) =>
      console.error("[RenderWorkerController] worker error:", err);

    const offscreen = canvas.transferControlToOffscreen();
    this.send({ type: "init", canvas: offscreen }, [offscreen]);
  }

  private send(msg: ToWorker, transfer: Transferable[] = []) {
    if (this.destroyed) return;
    this.worker.postMessage(msg, transfer);
  }

  private onMessage(msg: FromWorker) {
    switch (msg.type) {
      case "ready":
        this.ready = true;
        break;
      case "frameDone":
        this.busy = false;
        break;
      case "stats":
        this.onStats?.(msg.stats);
        break;
      case "ascii":
        this.pendingAscii.get(msg.id)?.resolve(msg.text);
        this.pendingAscii.delete(msg.id);
        break;
      case "captured":
        this.pendingCapture.get(msg.id)?.resolve(msg.blob);
        this.pendingCapture.delete(msg.id);
        break;
      case "error": {
        console.error("[render.worker]", msg.message);
        this.busy = false;
        if (msg.id !== undefined) {
          const err = new Error(msg.message);
          this.pendingAscii.get(msg.id)?.reject(err);
          this.pendingAscii.delete(msg.id);
          this.pendingCapture.get(msg.id)?.reject(err);
          this.pendingCapture.delete(msg.id);
        }
        break;
      }
    }
  }

  isReady() {
    return this.ready;
  }

  /** True when a new frame can be accepted without piling up work. */
  isIdle() {
    return this.ready && !this.busy;
  }

  /** Calls every animation frame. Drops the frame when the worker is busy. */
  sendFrame(frame: FrameCrop) {
    if (this.destroyed || !this.ready || this.busy) return;
    this.busy = true;
    cropBitmap(frame)
      .then((bitmap) => {
        if (this.destroyed) return bitmap.close();
        this.send({ type: "frame", bitmap, mirrored: frame.mirrored }, [
          bitmap,
        ]);
      })
      .catch((err) => {
        this.busy = false;
        console.error(
          "[RenderWorkerController] createImageBitmap failed:",
          err
        );
      });
  }

  setSettings(settings: AsciiSettings) {
    // JSON round-trip guarantees postMessage can't hit DataCloneError.
    this.send({
      type: "settings",
      settings: JSON.parse(JSON.stringify(settings)),
    });
  }

  resize(width: number, height: number) {
    this.send({ type: "resize", width, height });
  }

  setRecordSink(port: MessagePort) {
    this.send({ type: "recordSink", port }, [port]);
  }

  startRecording() {
    this.send({ type: "recordStart" });
  }

  stopRecording() {
    this.send({ type: "recordStop" });
  }

  async getAsciiText(frame: FrameCrop): Promise<string> {
    const bitmap = await cropBitmap(frame);
    return new Promise<string>((resolve, reject) => {
      if (this.destroyed) {
        bitmap.close();
        return reject(new Error("Controller destroyed"));
      }
      const id = this.nextId++;
      this.pendingAscii.set(id, { resolve, reject });
      this.send({ type: "getAscii", id, bitmap, mirrored: frame.mirrored }, [
        bitmap,
      ]);
    });
  }

  /** Hi-res capture from a raw frame. Resolves with a data URL. */
  async captureImage(frame: FrameCrop, outputSize: Size): Promise<string> {
    const bitmap = await cropBitmap(frame);
    const blob = await new Promise<Blob | null>((resolve, reject) => {
      if (this.destroyed) {
        bitmap.close();
        return reject(new Error("Controller destroyed"));
      }
      const id = this.nextId++;
      this.pendingCapture.set(id, { resolve, reject });
      this.send(
        { type: "capture", id, bitmap, outputSize, mirrored: frame.mirrored },
        [bitmap]
      );
    });
    if (!blob) throw new Error("Capture failed");

    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  }

  destroy() {
    this.destroyed = true;
    const err = new Error("Controller destroyed");
    this.pendingAscii.forEach((p) => p.reject(err));
    this.pendingCapture.forEach((p) => p.reject(err));
    this.pendingAscii.clear();
    this.pendingCapture.clear();
    this.worker.terminate();
  }
}
