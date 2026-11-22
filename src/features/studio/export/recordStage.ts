import type { AsciiSettings, Size } from "@/shared/types";

import type { StudioWorkerController } from "../worker/StudioWorkerController";

interface RecordStageOptions {
  recorder: MediaRecorder;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  track: MediaStreamTrack & { requestFrame?: () => void };
  video: HTMLVideoElement;
  controller: StudioWorkerController;
  settings: AsciiSettings;
  duration: number;
  box: Size;
  signal: AbortSignal;
  onProgress: (value: number) => void;
  onStage: (stage: "encoding") => void;
}

async function renderFrame(
  controller: StudioWorkerController,
  frame: VideoFrame,
  video: HTMLVideoElement,
  settings: AsciiSettings,
  box: Size
) {
  try {
    return await controller.renderVideoFrame(
      frame,
      video.videoWidth,
      video.videoHeight,
      video.currentTime,
      settings,
      box
    );
  } finally {
    frame.close();
  }
}

/**
 * Drive MediaRecorder in real time: render each presented video frame, push it
 * to the canvas stream, and stop when the clip ends or the export is canceled.
 */
export async function recordStage(options: RecordStageOptions): Promise<Blob> {
  const { recorder, canvas, ctx, track, video, controller, settings } = options;
  const { duration, box, signal, onProgress, onStage } = options;

  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  const stopped = new Promise<void>((resolve, reject) => {
    recorder.onstop = () => resolve();
    recorder.onerror = () => reject(new Error("Video recording failed."));
  });

  const cleanup: Array<() => void> = [];
  const abortPromise = new Promise<never>((_, reject) => {
    const onAbort = () =>
      reject(new DOMException("Export canceled", "AbortError"));
    signal.addEventListener("abort", onAbort, { once: true });
    cleanup.push(() => signal.removeEventListener("abort", onAbort));
  });

  let sized = false;
  let inFlight = false;

  const pump = async () => {
    if (inFlight || video.readyState < 2) return;
    inFlight = true;
    try {
      const frame = new VideoFrame(video, {
        timestamp: Math.round(video.currentTime * 1e6),
      });
      const bitmap = await renderFrame(controller, frame, video, settings, box);

      if (!sized) {
        canvas.width = Math.max(2, bitmap.width & ~1);
        canvas.height = Math.max(2, bitmap.height & ~1);
        sized = true;
      }

      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      track.requestFrame?.();

      onProgress(
        Math.min(0.95, (video.currentTime / Math.max(duration, 0.001)) * 0.95)
      );
    } catch (err) {
      console.error("[Studio] Stage A frame failed", err);
    } finally {
      inFlight = false;
    }
  };

  const onVideoFrame = () => {
    if (signal.aborted) return;
    void pump();
    video.requestVideoFrameCallback(onVideoFrame);
  };

  const ended = new Promise<void>((resolve) => {
    const onEnded = () => resolve();
    video.addEventListener("ended", onEnded, { once: true });
    cleanup.push(() => video.removeEventListener("ended", onEnded));
  });

  try {
    if (typeof video.requestVideoFrameCallback === "function") {
      video.requestVideoFrameCallback(onVideoFrame);
    } else {
      const interval = window.setInterval(() => void pump(), 1000 / 30);
      cleanup.push(() => window.clearInterval(interval));
    }

    recorder.start(1000);
    await video.play();

    await Promise.race([ended, abortPromise]);
    onStage("encoding");
    recorder.stop();
    await stopped;

    return new Blob(chunks, { type: recorder.mimeType });
  } finally {
    cleanup.forEach((fn) => fn());
    if (recorder.state !== "inactive") recorder.stop();
  }
}
