import type { AsciiSettings, Size } from "@/shared/types";

export type StudioFrame = ImageBitmap | VideoFrame;

export type ToStudioWorker =
  | { type: "init"; canvas: OffscreenCanvas }
  | { type: "setImage"; bitmap: ImageBitmap }
  | {
      type: "setFrame";
      id: number;
      frame: StudioFrame;
      width: number;
      height: number;
      /** Media time in seconds, used to seed frame-stable noise. */
      time: number;
    }
  | { type: "settings"; settings: AsciiSettings }
  | { type: "resize"; width: number; height: number }
  | { type: "render" }
  | { type: "capture"; id: number; outputSize: Size }
  | {
      type: "renderFrame";
      id: number;
      frame: StudioFrame;
      width: number;
      height: number;
      time: number;
      settings: AsciiSettings;
      outputSize: Size;
    }
  | { type: "getAscii"; id: number };

export type FromStudioWorker =
  | { type: "ready" }
  | { type: "rendered" }
  | { type: "frameRendered"; id: number }
  | { type: "frameBitmap"; id: number; bitmap: ImageBitmap }
  | { type: "captured"; id: number; blob: Blob | null }
  | { type: "ascii"; id: number; text: string }
  | { type: "error"; message: string; id?: number };
