import { useCallback, useRef } from "react";

import type { StudioWorkerController } from "../worker/StudioWorkerController";

/**
 * Sends one frame at a time to the worker. If the worker is still rendering,
 * the next frame is dropped rather than queued.
 */
export function useVideoFrameSender(controller: StudioWorkerController | null) {
  const inFlight = useRef(false);

  return useCallback(
    async (element: HTMLVideoElement) => {
      if (!controller || inFlight.current) return;
      if (element.readyState < 2 || element.videoWidth <= 0) return;

      inFlight.current = true;
      try {
        let frame: ImageBitmap | VideoFrame;
        try {
          frame =
            typeof VideoFrame === "function"
              ? new VideoFrame(element, {
                  timestamp: Math.round(element.currentTime * 1e6),
                })
              : await createImageBitmap(element);
        } catch {
          frame = await createImageBitmap(element);
        }

        if (!element.isConnected) {
          frame.close();
          return;
        }

        await controller.setFrame(
          frame,
          element.videoWidth,
          element.videoHeight,
          element.currentTime
        );
      } catch (err) {
        console.error("[Studio] Could not send video frame", err);
      } finally {
        inFlight.current = false;
      }
    },
    [controller]
  );
}
