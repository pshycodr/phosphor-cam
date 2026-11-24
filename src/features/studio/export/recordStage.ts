import type { AsciiSettings, Size } from "@/shared/types";

import type { StudioWorkerController } from "../worker/StudioWorkerController";
import { getBackgroundColor } from "./output";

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

// `VideoFrame` is not available everywhere; a bitmap works just as well.
function captureFrame(video: HTMLVideoElement) {
  if (typeof VideoFrame === "function") {
    return new VideoFrame(video, {
      timestamp: Math.round(video.currentTime * 1e6),
    });
  }
  return createImageBitmap(video);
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

  const background = getBackgroundColor(settings);
  let inFlight = false;
  let rendered = 0;
  let firstError: unknown = null;
  const pump = async () => {
    if (inFlight || video.readyState < 2) return;
    inFlight = true;
    try {
      const frame = await captureFrame(video);
      const bitmap = await controller.renderVideoFrame(
        frame,
        video.videoWidth,
        video.videoHeight,
        video.currentTime,
        settings,
        box
      );

      ctx.fillStyle = background;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      track.requestFrame?.();
      rendered++;

      onProgress(
        Math.min(0.95, (video.currentTime / Math.max(duration, 0.001)) * 0.95)
      );
    } catch (err) {
      firstError ??= err;
      console.error("[Studio] Stage A frame failed", err);
    } finally {
      inFlight = false;
    }
  };

  let frameHandle = 0;
  const onVideoFrame = () => {
    if (signal.aborted) return;
    void pump();
    frameHandle = video.requestVideoFrameCallback(onVideoFrame);
  };

  const ended = new Promise<void>((resolve) => {
    const onEnded = () => resolve();
    video.addEventListener("ended", onEnded, { once: true });
    cleanup.push(() => video.removeEventListener("ended", onEnded));
  });

  try {
    // Draw the first frame before recording starts, so the stream never opens
    // on an empty canvas.
    await pump();

    if (typeof video.requestVideoFrameCallback === "function") {
      frameHandle = video.requestVideoFrameCallback(onVideoFrame);
      cleanup.push(() => video.cancelVideoFrameCallback?.(frameHandle));
    } else {
      const interval = window.setInterval(() => void pump(), 1000 / 30);
      cleanup.push(() => window.clearInterval(interval));
    }

    recorder.start(1000);
    try {
      await video.play();
    } catch {
      throw new Error(
        "Playback was blocked, so the export could not run. Choose Mute and try again."
      );
    }

    await Promise.race([ended, abortPromise]);
    onStage("encoding");
    recorder.stop();
    await stopped;

    if (rendered === 0) {
      throw firstError instanceof Error
        ? firstError
        : new Error(
            "No frames could be captured. Try another format or export at a smaller size."
          );
    }

    return new Blob(chunks, { type: recorder.mimeType });
  } finally {
    cleanup.forEach((fn) => fn());
    if (recorder.state !== "inactive") recorder.stop();
  }
}
