import type { AsciiSettings, EffectKey, EffectProps } from "@/shared/types";

import type { VideoExportStage as ExportStage } from "../export/types";
import type {
  LoadedImageSource,
  LoadedVideoSource,
  StudioSource,
} from "../media/types";
import type { StudioWorkerController } from "../worker/StudioWorkerController";

export type VideoExportStage = ExportStage | null;

export type PlaybackHold = "settings" | "export" | null;

export interface StudioState {
  source: StudioSource | null;
  /** True when the loaded media was replaced in this session. */
  sourceDirty: boolean;
  settings: AsciiSettings;
  history: AsciiSettings[];
  historyIndex: number;
  zoom: number;
  pan: { x: number; y: number };
  isComparing: boolean;
  isExportModalOpen: boolean;
  isExporting: boolean;
  exportProgress: number;
  exportStage: VideoExportStage;
  exportCancel: (() => void) | null;
  workerController: StudioWorkerController | null;

  // Video transport
  isPlaying: boolean;
  isMuted: boolean;
  isLooping: boolean;
  videoError: string | null;
  playbackHold: PlaybackHold;

  // Actions
  setWorkerController: (controller: StudioWorkerController | null) => void;
  loadSource: (source: StudioSource) => void;
  loadImage: (
    file: File | null,
    url: string,
    name: string,
    width: number,
    height: number
  ) => void;
  loadVideo: (source: Omit<LoadedVideoSource, "kind" | "aspectRatio">) => void;
  clearSource: () => void;
  updateSettings: (
    patch: Partial<AsciiSettings>,
    recordHistory?: boolean
  ) => void;
  updateEffect: (
    key: EffectKey,
    patch: Partial<EffectProps>,
    recordHistory?: boolean
  ) => void;
  /** Push the current settings onto the undo stack (one entry per gesture). */
  commitHistory: () => void;
  applyPreset: (presetSettings: Partial<AsciiSettings>) => void;
  resetSettings: () => void;
  undo: () => void;
  redo: () => void;
  setZoom: (zoom: number | ((prev: number) => number)) => void;
  setPan: (
    pan:
      | { x: number; y: number }
      | ((prev: { x: number; y: number }) => { x: number; y: number })
  ) => void;
  resetZoomAndPan: () => void;
  setIsComparing: (comparing: boolean) => void;
  setIsExportModalOpen: (open: boolean) => void;
  setIsExporting: (exporting: boolean) => void;
  setExportProgress: (progress: number) => void;
  setExportStage: (stage: VideoExportStage) => void;
  setExportCancel: (cancel: (() => void) | null) => void;
  setIsPlaying: (playing: boolean) => void;
  setIsMuted: (muted: boolean) => void;
  setIsLooping: (looping: boolean) => void;
  setVideoError: (error: string | null) => void;
  setPlaybackHold: (hold: PlaybackHold) => void;
  /** Drops the loaded media, its undo history and the current worker session. */
  discardSession: () => void;
}

export type StoreSet = (
  partial: Partial<StudioState> | ((state: StudioState) => Partial<StudioState>)
) => void;

export type StoreGet = () => StudioState;

export type { LoadedImageSource, LoadedVideoSource };
