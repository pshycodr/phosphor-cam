import type { Size } from "@/shared/types";

export const RECORDING_FPS = 30;

const MAX_EDGE = 1920;
const MAX_PIXELS = 3_000_000;

const even = (value: number) => Math.max(2, Math.round(value / 2) * 2);

/** Scale the viewport frame up to a high-resolution recording size. */
export function getRecordingSize(frame: Size): Size {
  const area = frame.width * frame.height;
  if (area < 4) return { width: 2, height: 2 };

  const longEdge = Math.max(frame.width, frame.height);
  const scale = Math.min(MAX_EDGE / longEdge, Math.sqrt(MAX_PIXELS / area));

  return {
    width: even(frame.width * scale),
    height: even(frame.height * scale),
  };
}

export interface RecordingSurface {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  stream: MediaStream;
  track: MediaStreamTrack;
}

/** A detached canvas that MediaRecorder can capture at the full size. */
export function createRecordingSurface(size: Size): RecordingSurface {
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;

  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) throw new Error("Could not create the recording canvas");

  const stream = canvas.captureStream(RECORDING_FPS);
  const track = stream.getVideoTracks()[0];
  if (!track) throw new Error("Could not capture the recording canvas");

  return { canvas, ctx, stream, track };
}
