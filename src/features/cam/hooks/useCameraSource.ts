import type { RefObject } from "react";
import { useEffect, useMemo, useRef } from "react";

import type { FrameSource } from "../types";

export interface FrameBox {
  /** Target frame size in CSS pixels. */
  width: number;
  height: number;
  mirrored: boolean;
}

/** Same math as CSS `object-fit: cover`: the source rect that fills the target. */
export function coverCrop(
  vw: number,
  vh: number,
  targetW: number,
  targetH: number
) {
  const targetRatio = targetW / targetH;
  const videoRatio = vw / vh;
  let sw = vw;
  let sh = vh;

  if (videoRatio > targetRatio) {
    sw = vh * targetRatio;
  } else {
    sh = vw / targetRatio;
  }

  return { sx: (vw - sw) / 2, sy: (vh - sh) / 2, sw, sh };
}

const MAX_PIXELS = 320_000;
const MAX_EDGE = 640;

/**
 * Streams the camera as a crop request. Renderers only sample one colour per
 * character cell (about 40×55 here), so the frame is scaled down before it
 * leaves the video element and never touches a full-size canvas on the main
 * thread.
 */
export function useCameraSource(
  stream: MediaStream | null,
  videoRef: RefObject<HTMLVideoElement | null>,
  box: FrameBox
): FrameSource {
  const boxRef = useRef(box);

  useEffect(() => {
    boxRef.current = box;
  }, [box]);

  useEffect(() => {
    const video = videoRef.current;

    if (!video || !stream) return;

    video.srcObject = stream;

    video.play().catch(() => {});
  }, [stream, videoRef]);

  return useMemo(() => {
    return {
      isReady: () => {
        const video = videoRef.current;
        return !!video && video.readyState === 4;
      },
      getFrame: () => {
        const video = videoRef.current;
        const { width, height, mirrored } = boxRef.current;

        if (
          !video ||
          video.readyState < 2 ||
          !video.videoWidth ||
          width < 1 ||
          height < 1
        ) {
          return null;
        }

        const crop = coverCrop(
          video.videoWidth,
          video.videoHeight,
          width,
          height
        );
        const sx = Math.floor(crop.sx);
        const sy = Math.floor(crop.sy);
        const sw = Math.max(1, Math.floor(crop.sw));
        const sh = Math.max(1, Math.floor(crop.sh));
        const scale = Math.min(
          1,
          MAX_EDGE / Math.max(sw, sh),
          Math.sqrt(MAX_PIXELS / (sw * sh))
        );

        return {
          source: video,
          sx,
          sy,
          sw,
          sh,
          width: Math.max(1, Math.round(sw * scale)),
          height: Math.max(1, Math.round(sh * scale)),
          mirrored,
        };
      },
    };
  }, [videoRef]);
}
