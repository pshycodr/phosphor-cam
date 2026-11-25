import type { AsciiSettings, Size } from "@/shared/types";

import type { StudioFrame, ToStudioWorker } from "./protocol";
import type { ControllerQueues } from "./routeMessage";

export interface RequestContext {
  destroyed: boolean;
  queues: ControllerQueues;
  nextId: () => number;
  send: (msg: ToStudioWorker, transfer?: Transferable[]) => void;
}

export function sendPreviewFrame(
  ctx: RequestContext,
  frame: StudioFrame,
  width: number,
  height: number,
  time: number
): Promise<void> {
  if (ctx.destroyed) {
    frame.close();
    return Promise.resolve();
  }

  const id = ctx.nextId();
  return new Promise<void>((resolve) => {
    ctx.queues.frames.add(id, resolve);
    try {
      ctx.send({ type: "setFrame", id, frame, width, height, time }, [
        frame as unknown as Transferable,
      ]);
    } catch {
      ctx.queues.frames.settle(id);
      frame.close();
    }
  });
}

export function sendRenderFrame(
  ctx: RequestContext,
  frame: StudioFrame,
  width: number,
  height: number,
  time: number,
  settings: AsciiSettings,
  outputSize: Size
): Promise<ImageBitmap> {
  if (ctx.destroyed) {
    frame.close();
    return Promise.reject(new Error("Worker destroyed"));
  }

  const id = ctx.nextId();
  return new Promise<ImageBitmap>((resolve, reject) => {
    ctx.queues.bitmaps.add(id, { resolve, reject });
    try {
      ctx.send(
        {
          type: "renderFrame",
          id,
          frame,
          width,
          height,
          time,
          settings: JSON.parse(JSON.stringify(settings)),
          outputSize,
        },
        [frame as unknown as Transferable]
      );
    } catch (err) {
      ctx.queues.bitmaps.reject(
        id,
        err instanceof Error ? err : new Error(String(err))
      );
      frame.close();
    }
  });
}

export function requestCapture(
  ctx: RequestContext,
  outputSize: Size
): Promise<Blob> {
  return new Promise<Blob>((resolve, reject) => {
    if (ctx.destroyed) return reject(new Error("Worker destroyed"));
    const id = ctx.nextId();
    ctx.queues.capture.add(id, {
      resolve: (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Capture produced null"));
      },
      reject,
    });
    ctx.send({ type: "capture", id, outputSize });
  });
}

export function requestAscii(ctx: RequestContext): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    if (ctx.destroyed) return reject(new Error("Worker destroyed"));
    const id = ctx.nextId();
    ctx.queues.ascii.add(id, { resolve, reject });
    ctx.send({ type: "getAscii", id });
  });
}
