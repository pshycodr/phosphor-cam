import { createDefaultSettings } from "@/shared/constants/defaultSettings";

import type { LoadedImageSource, StudioSource } from "../../media/types";
import { IDLE_TRANSPORT } from "../constants";
import { cloneSettings } from "../history";
import { revokeSourceUrl } from "../sourceUrl";
import type { StoreGet, StoreSet, StudioState } from "../types";

type SourceActions = Pick<
  StudioState,
  | "setWorkerController"
  | "loadSource"
  | "loadImage"
  | "loadVideo"
  | "clearSource"
  | "discardSession"
>;

export function createSourceSlice(set: StoreSet, get: StoreGet): SourceActions {
  return {
    setWorkerController: (controller) => set({ workerController: controller }),

    loadSource: (source: StudioSource) => {
      const previous = get().source;
      if (previous?.url && previous.url !== source.url) {
        revokeSourceUrl(previous);
      }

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
  };
}
