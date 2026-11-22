import type { Size } from "@/shared/types";

import type { LoadedVideoSource } from "../media/types";
import type { VideoFps } from "./types";

/** Long-edge cap, rounded to even pixels for H.264 compatibility. */
export function getVideoOutputBox(
  source: LoadedVideoSource,
  maxEdge: number
): Size {
  const longEdge = Math.max(source.nativeWidth, source.nativeHeight);
  const scale = Math.min(1, maxEdge / longEdge);
  const even = (value: number) => Math.max(2, Math.floor(value / 2) * 2);

  return {
    width: even(source.nativeWidth * scale),
    height: even(source.nativeHeight * scale),
  };
}

export function estimateBitrate(width: number, height: number, fps: number) {
  return Math.min(24e6, Math.max(3e6, Math.round(width * height * fps * 0.11)));
}

/** Rough output size in bytes, used for the pre-export warning only. */
export function estimateVideoSize(
  source: LoadedVideoSource,
  maxEdge: number,
  fps: VideoFps
): number {
  const box = getVideoOutputBox(source, maxEdge);
  const rate = fps === "source" ? (source.frameRate ?? 30) : fps;
  return (estimateBitrate(box.width, box.height, rate) / 8) * source.duration;
}

/** Seconds between output frames, or 0 to follow the source timing. */
export function frameStep(fps: VideoFps): number {
  return fps === "source" ? 0 : 1 / fps;
}

export function outputFileName(source: LoadedVideoSource, extension: string) {
  const base = source.name.replace(/\.[^/.]+$/, "");
  return `${base || "phosphor-video"}-phosphor-${Date.now()}.${extension}`;
}
