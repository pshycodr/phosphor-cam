import { createDefaultSettings } from "@/shared/constants/defaultSettings";
import type { AsciiSettings } from "@/shared/types";

import { appendHistory, cloneSettings, settingsEqual } from "../history";
import type { StoreGet, StoreSet, StudioState } from "../types";

type SettingsActions = Pick<
  StudioState,
  | "updateSettings"
  | "updateEffect"
  | "commitHistory"
  | "applyPreset"
  | "resetSettings"
  | "undo"
  | "redo"
>;

export function createSettingsSlice(
  set: StoreSet,
  get: StoreGet
): SettingsActions {
  return {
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

      const newHistory = appendHistory(history, historyIndex, next);
      set({
        settings: next,
        history: newHistory,
        historyIndex: newHistory.length - 1,
      });
    },

    updateEffect: (key, patch, recordHistory = true) => {
      const prev = get().settings;
      const nextEffects = {
        ...prev.effects,
        [key]: { ...prev.effects[key], ...patch },
      };
      get().updateSettings({ effects: nextEffects }, recordHistory);
    },

    commitHistory: () => {
      const { settings, history, historyIndex } = get();
      const current = history[historyIndex];
      if (current && settingsEqual(current, settings)) return;

      const newHistory = appendHistory(history, historyIndex, settings);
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
      const newHistory = appendHistory(history, historyIndex, next);
      set({
        settings: next,
        history: newHistory,
        historyIndex: newHistory.length - 1,
      });
    },

    resetSettings: () => {
      const next = createDefaultSettings();
      const { history, historyIndex } = get();
      const newHistory = appendHistory(history, historyIndex, next);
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
  };
}
