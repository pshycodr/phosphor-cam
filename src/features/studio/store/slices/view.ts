import type { StoreSet, StudioState } from "../types";

type ViewActions = Pick<
  StudioState,
  "setZoom" | "setPan" | "resetZoomAndPan" | "setIsComparing"
>;

export function createViewSlice(set: StoreSet): ViewActions {
  return {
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
  };
}
