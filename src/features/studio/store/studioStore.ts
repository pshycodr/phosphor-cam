import { create } from "zustand";

import { createDefaultSettings } from "@/shared/constants/defaultSettings";
import type {
  AsciiSettings,
  EffectKey,
  EffectProps,
  EffectsSettings,
} from "@/shared/types";

import type {
  LoadedImageSource,
  LoadedVideoSource,
  StudioSource,
} from "../media/types";
import type { StudioWorkerController } from "../worker/StudioWorkerController";

export type VideoExportStage = "rendering" | "encoding" | "saving" | null;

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
  /** Drops the loaded media, its undo history and the current worker session. */
  discardSession: () => void;
}

const MAX_HISTORY = 30;

function cloneSettings(s: AsciiSettings): AsciiSettings {
  return JSON.parse(JSON.stringify(s));
}

function settingsEqual(a: AsciiSettings, b: AsciiSettings) {
  return JSON.stringify(a) === JSON.stringify(b);
}

function isBlobUrl(url: string) {
  return url.startsWith("blob:");
}

function revokeSourceUrl(source: StudioSource | null) {
  if (source?.url && isBlobUrl(source.url)) URL.revokeObjectURL(source.url);
}

const IDLE_TRANSPORT = {
  isPlaying: false,
  isMuted: true,
  isLooping: false,
  videoError: null,
} as const;

export const useStudioStore = create<StudioState>((set, get) => ({
  source: null,
  sourceDirty: false,
  settings: createDefaultSettings(),
  history: [createDefaultSettings()],
  historyIndex: 0,
  zoom: 1,
  pan: { x: 0, y: 0 },
  isComparing: false,
  isExportModalOpen: false,
  isExporting: false,
  exportProgress: 0,
  exportStage: null,
  exportCancel: null,
  workerController: null,

  isPlaying: false,
  isMuted: true,
  isLooping: false,
  videoError: null,

  setWorkerController: (c) => set({ workerController: c }),

  loadSource: (source) => {
    const previous = get().source;
    if (previous?.url && previous.url !== source.url) revokeSourceUrl(previous);

    // A new source starts a new edit session, so its history begins at the
    // settings it loaded with. Replacing media in a live session is still a
    // dirty change worth confirming on exit.
    const settings = get().settings;
    const replaced = previous !== null;
    const sourceDirty = replaced
      ? previous.kind === "video" ||
        source.kind === "video" ||
        get().sourceDirty
      : false;

    set({
      source,
      sourceDirty,
      settings,
      history: [cloneSettings(settings)],
      historyIndex: 0,
      zoom: 1,
      pan: { x: 0, y: 0 },
      isComparing: false,
      isExportModalOpen: false,
      isExporting: false,
      exportProgress: 0,
      exportStage: null,
      exportCancel: null,
      ...IDLE_TRANSPORT,
    });
  },

  loadImage: (file, url, name, width, height) => {
    const image: LoadedImageSource = {
      kind: "image",
      file,
      url,
      name,
      width,
      height,
      aspectRatio: width / height,
    };
    get().loadSource(image);
  },

  loadVideo: (source) => {
    get().loadSource({
      ...source,
      kind: "video",
      aspectRatio: source.width / source.height,
    });
  },

  clearSource: () => {
    revokeSourceUrl(get().source);
    set({
      source: null,
      sourceDirty: false,
      zoom: 1,
      pan: { x: 0, y: 0 },
      ...IDLE_TRANSPORT,
    });
  },

  updateSettings: (patch, recordHistory = true) => {
    const prev = get().settings;
    const next: AsciiSettings = { ...prev, ...patch };

    if (!recordHistory) {
      set({ settings: next });
      return;
    }

    const { history, historyIndex } = get();
    const current = history[historyIndex];
    if (current && settingsEqual(current, next)) {
      set({ settings: next });
      return;
    }

    const truncatedHistory = history.slice(0, historyIndex + 1);
    const newHistory = [...truncatedHistory, cloneSettings(next)].slice(
      -MAX_HISTORY
    );

    set({
      settings: next,
      history: newHistory,
      historyIndex: newHistory.length - 1,
    });
  },

  updateEffect: (key, patch, recordHistory = true) => {
    const prev = get().settings;
    const currentEffect = prev.effects[key];
    const nextEffects: EffectsSettings = {
      ...prev.effects,
      [key]: { ...currentEffect, ...patch },
    };
    get().updateSettings({ effects: nextEffects }, recordHistory);
  },

  commitHistory: () => {
    const { settings, history, historyIndex } = get();
    const current = history[historyIndex];
    if (current && settingsEqual(current, settings)) return;

    const newHistory = [
      ...history.slice(0, historyIndex + 1),
      cloneSettings(settings),
    ].slice(-MAX_HISTORY);

    set({
      history: newHistory,
      historyIndex: newHistory.length - 1,
    });
  },

  applyPreset: (presetSettings) => {
    const prev = get().settings;
    const next: AsciiSettings = {
      ...prev,
      ...presetSettings,
      effects: {
        ...prev.effects,
        ...(presetSettings.effects || {}),
      },
      color: {
        ...prev.color,
        ...(presetSettings.color || {}),
      },
    };

    if (settingsEqual(prev, next)) return;

    const { history, historyIndex } = get();
    const truncatedHistory = history.slice(0, historyIndex + 1);
    const newHistory = [...truncatedHistory, cloneSettings(next)].slice(
      -MAX_HISTORY
    );

    set({
      settings: next,
      history: newHistory,
      historyIndex: newHistory.length - 1,
    });
  },

  resetSettings: () => {
    const next = createDefaultSettings();
    const { history, historyIndex } = get();
    const truncatedHistory = history.slice(0, historyIndex + 1);
    const newHistory = [...truncatedHistory, next].slice(-MAX_HISTORY);

    set({
      settings: next,
      history: newHistory,
      historyIndex: newHistory.length - 1,
    });
  },

  undo: () => {
    const { history, historyIndex } = get();
    if (historyIndex > 0) {
      const nextIndex = historyIndex - 1;
      set({
        settings: cloneSettings(history[nextIndex]),
        historyIndex: nextIndex,
      });
    }
  },

  redo: () => {
    const { history, historyIndex } = get();
    if (historyIndex < history.length - 1) {
      const nextIndex = historyIndex + 1;
      set({
        settings: cloneSettings(history[nextIndex]),
        historyIndex: nextIndex,
      });
    }
  },

  setZoom: (updater) =>
    set((state) => ({
      zoom: typeof updater === "function" ? updater(state.zoom) : updater,
    })),

  setPan: (updater) =>
    set((state) => ({
      pan: typeof updater === "function" ? updater(state.pan) : updater,
    })),

  resetZoomAndPan: () => set({ zoom: 1, pan: { x: 0, y: 0 } }),

  setIsComparing: (comparing) => set({ isComparing: comparing }),

  setIsExportModalOpen: (open) => set({ isExportModalOpen: open }),

  setIsExporting: (exporting) =>
    set(
      exporting
        ? { isExporting: true, exportProgress: 0, exportStage: "rendering" }
        : {
            isExporting: false,
            exportProgress: 0,
            exportStage: null,
            exportCancel: null,
          }
    ),

  setExportProgress: (progress) =>
    set({ exportProgress: Math.min(1, Math.max(0, progress)) }),

  setExportStage: (stage) => set({ exportStage: stage }),

  setExportCancel: (cancel) => set({ exportCancel: cancel }),

  setIsPlaying: (playing) => set({ isPlaying: playing }),

  setIsMuted: (muted) => set({ isMuted: muted }),

  setIsLooping: (looping) => set({ isLooping: looping }),

  setVideoError: (error) => set({ videoError: error }),

  discardSession: () => {
    revokeSourceUrl(get().source);

    const settings = createDefaultSettings();

    set({
      source: null,
      sourceDirty: false,
      settings,
      history: [cloneSettings(settings)],
      historyIndex: 0,
      zoom: 1,
      pan: { x: 0, y: 0 },
      isComparing: false,
      isExportModalOpen: false,
      isExporting: false,
      exportProgress: 0,
      exportStage: null,
      exportCancel: null,
      workerController: null,
      ...IDLE_TRANSPORT,
    });
  },
}));

/** True once a setting changed or the loaded media was replaced. */
export const selectIsDirty = (state: StudioState) =>
  state.historyIndex > 0 || state.sourceDirty;
