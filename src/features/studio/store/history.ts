import type { AsciiSettings } from "@/shared/types";

export const MAX_HISTORY = 30;

export function cloneSettings(settings: AsciiSettings): AsciiSettings {
  return JSON.parse(JSON.stringify(settings));
}

export function settingsEqual(a: AsciiSettings, b: AsciiSettings) {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** Truncate any redo entries and append one snapshot, capped at the limit. */
export function appendHistory(
  history: AsciiSettings[],
  historyIndex: number,
  settings: AsciiSettings
): AsciiSettings[] {
  return [...history.slice(0, historyIndex + 1), cloneSettings(settings)].slice(
    -MAX_HISTORY
  );
}
