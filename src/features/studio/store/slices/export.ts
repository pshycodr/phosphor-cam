import type { StoreSet, StudioState } from "../types";

type ExportActions = Pick<
  StudioState,
  | "setIsExportModalOpen"
  | "setIsExporting"
  | "setExportProgress"
  | "setExportStage"
  | "setExportCancel"
>;

export function createExportSlice(set: StoreSet): ExportActions {
  return {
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
  };
}
