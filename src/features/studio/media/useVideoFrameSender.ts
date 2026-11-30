import { useCallback, useRef } from "react";

import type { StudioWorkerController } from "../worker/StudioWorkerController";

async function captureFrame(element: HTMLVideoElement) {
  try {
    return typeof VideoFrame === "function"
      ? new VideoFrame(element, {
          timestamp: Math.round(element.currentTime * 1e6),
        })
      : await createImageBitmap(element);
  } catch {
    return createImageBitmap(element);
  }
}

export function useVideoFrameSender(controller: StudioWorkerController | null) {
  const inFlight = useRef(false);
  const latest = useRef<HTMLVideoElement | null>(null);

  return useCallback(
    async (element: HTMLVideoElement) => {
      if (!controller || element.readyState < 2 || element.videoWidth <= 0) {
        return;
      }

      if (inFlight.current) {
        latest.current = element;
        return;
      }

      inFlight.current = true;
      try {
        let target: HTMLVideoElement | null = element;

        while (target) {
          try {
            const frame = await captureFrame(target);

            if (!target.isConnected) {
              frame.close();
              latest.current = null;
              break;
            }

            await controller.setFrame(
              frame,
              target.videoWidth,
              target.videoHeight,
              target.currentTime
            );
          } catch (err) {
            console.error("[Studio] Could not send video frame", err);
          }

          target = latest.current;
          latest.current = null;
        }
      } finally {
        inFlight.current = false;
      }
    },
    [controller]
  );
}
