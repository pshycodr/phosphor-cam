import type { AsciiSettings, RenderMode, Size } from "@/shared/types";

export type RenderModeConfig = {
  [T in RenderMode]: {
    key: T;
    label: Uppercase<T>;
  };
}[RenderMode];

export type CameraFacingMode = "user" | "environment";

export type { AspectRatio } from "@/shared/types";

export type ProcessingStats = {
  fps: number;
  renderTime: number;
};

/**
 * The source crop for one preview frame. The bitmap is created from the video
 * element directly, so cropping and scaling happen in the browser's image
 * pipeline instead of a full-size canvas on the main thread.
 */
export interface FrameCrop {
  source: HTMLVideoElement;
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  width: number;
  height: number;
  mirrored: boolean;
}

export interface FrameSource {
  getFrame: () => FrameCrop | null;
  isReady: () => boolean;
}

export type ToWorker =
  | { type: "init"; canvas: OffscreenCanvas }
  | { type: "settings"; settings: AsciiSettings }
  | { type: "resize"; width: number; height: number }
  | { type: "frame"; bitmap: ImageBitmap; mirrored: boolean }
  | {
      type: "getAscii";
      id: number;
      bitmap: ImageBitmap;
      mirrored: boolean;
    }
  | {
      type: "capture";
      id: number;
      bitmap: ImageBitmap;
      outputSize: Size;
      mirrored: boolean;
    }
  | { type: "recordSink"; port: MessagePort }
  | { type: "recordStart" }
  | { type: "recordStop" };

export type FromWorker =
  | { type: "ready" }
  | { type: "frameDone" }
  | { type: "stats"; stats: ProcessingStats }
  | { type: "ascii"; id: number; text: string }
  | { type: "captured"; id: number; blob: Blob | null }
  | { type: "error"; message: string; id?: number };
