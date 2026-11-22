import { create } from "zustand";

import { createDefaultSettings } from "@/shared/constants/defaultSettings";

import { IDLE_TRANSPORT } from "./constants";
import { createExportSlice } from "./slices/export";
import { createSettingsSlice } from "./slices/settings";
import { createSourceSlice } from "./slices/source";
import { createTransportSlice } from "./slices/transport";
import { createViewSlice } from "./slices/view";
import type { StudioState } from "./types";

export type { StudioState, VideoExportStage } from "./types";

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

  ...IDLE_TRANSPORT,

  ...createSourceSlice(set, get),
  ...createSettingsSlice(set, get),
  ...createViewSlice(set),
  ...createExportSlice(set),
  ...createTransportSlice(set),
}));

/** True once a setting changed or the loaded media was replaced. */
export const selectIsDirty = (state: StudioState) =>
  state.historyIndex > 0 || state.sourceDirty;
