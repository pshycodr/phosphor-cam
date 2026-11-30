import { useEffect } from "react";

import type { StudioWorkerController } from "../worker/StudioWorkerController";

const FALLBACK_FPS = 30;

/**
 * Frame pump. requestVideoFrameCallback fires once per presented frame and
 * naturally stops when paused; rAF is the fallback for browsers without it.
 */
export function useVideoFramePump(
  video: HTMLVideoElement | null,
  controller: StudioWorkerController | null,
  sendFrame: (element: HTMLVideoElement) => Promise<void>
) {
  useEffect(() => {
    if (!video || !controller) return;

    let cancelled = false;
    let rvfcHandle = 0;
    let rafHandle = 0;
    let lastTime = -1;

    const pump = () => {
      if (cancelled || document.hidden) return;
      if (video.readyState >= 2 && video.currentTime !== lastTime) {
        lastTime = video.currentTime;
        void sendFrame(video);
      }
    };

    if (typeof video.requestVideoFrameCallback === "function") {
      const onVideoFrame = () => {
        if (cancelled) return;
        pump();
        rvfcHandle = video.requestVideoFrameCallback(onVideoFrame);
      };
      rvfcHandle = video.requestVideoFrameCallback(onVideoFrame);

      return () => {
        cancelled = true;
        if (rvfcHandle) video.cancelVideoFrameCallback?.(rvfcHandle);
      };
    }

    let last = 0;
    const onAnimationFrame = (now: number) => {
      if (cancelled) return;
      if (now - last >= 1000 / FALLBACK_FPS) {
        last = now;
        pump();
      }
      if (!video.paused) rafHandle = requestAnimationFrame(onAnimationFrame);
    };
    const start = () => {
      cancelAnimationFrame(rafHandle);
      rafHandle = requestAnimationFrame(onAnimationFrame);
    };
    video.addEventListener("play", start);
    video.addEventListener("seeked", pump);
    start();

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafHandle);
      video.removeEventListener("play", start);
      video.removeEventListener("seeked", pump);
    };
  }, [video, controller, sendFrame]);
}
