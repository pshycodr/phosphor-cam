import type { AsciiSettings } from "@/shared/types";

import type { LoadedVideoSource } from "../media/types";
import type { StudioWorkerController } from "../worker/StudioWorkerController";

export type VideoContainer = "mp4" | "webm";
export type VideoFps = "source" | 30 | 24;
export type VideoExportStage = "rendering" | "encoding" | "saving";

export interface VideoExportOptions {
  source: LoadedVideoSource;
  settings: AsciiSettings;
  container: VideoContainer;
  fps: VideoFps;
  keepAudio: boolean;
  /** Long-edge cap in pixels. */
  maxEdge: number;
  controller: StudioWorkerController;
  onProgress: (value: number) => void;
  onStage: (stage: VideoExportStage) => void;
  signal: AbortSignal;
}

export interface VideoExportResult {
  blob: Blob;
  extension: string;
}

export interface VideoExportCapabilities {
  mp4: boolean;
  webm: boolean;
  /** True when the WebCodecs offline path is available. */
  webCodecs: boolean;
}
