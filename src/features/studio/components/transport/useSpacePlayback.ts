import { useEffect } from "react";

import { useStudioStore } from "../../store/studioStore";

function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return Boolean(
    target.closest(
      'input, textarea, select, [contenteditable="true"], [role="textbox"]'
    )
  );
}

/** Space toggles video playback unless the user is typing or on a control. */
export function useSpacePlayback() {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.defaultPrevented) return;
      if (isTypingTarget(e.target)) return;
      if (
        e.target instanceof HTMLElement &&
        e.target.closest("button, a, [role='button']")
      ) {
        return;
      }

      e.preventDefault();
      const state = useStudioStore.getState();
      if (state.source?.kind !== "video" || state.isExporting) return;
      state.setIsPlaying(!state.isPlaying);
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}
