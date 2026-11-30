import { useEffect, useRef } from "react";

import { useStudioStore } from "../store/studioStore";

const RESUME_DELAY_MS = 300;

/** Freezes playback while settings change, then resumes after a pause. */
export function useSettingsPlaybackHold(video: HTMLVideoElement | null) {
  const timer = useRef<number | null>(null);

  useEffect(() => {
    if (!video) return;

    const clearTimer = () => {
      if (timer.current !== null) {
        window.clearTimeout(timer.current);
        timer.current = null;
      }
    };

    const unsubscribe = useStudioStore.subscribe((state, prev) => {
      if (state.settings === prev.settings) return;
      if (state.playbackHold === "export") return;
      if (!state.isPlaying) return;

      if (state.playbackHold !== "settings") {
        state.setPlaybackHold("settings");
        video.pause();
      }

      clearTimer();
      timer.current = window.setTimeout(() => {
        timer.current = null;
        const now = useStudioStore.getState();
        if (now.playbackHold === "settings") now.setPlaybackHold(null);
      }, RESUME_DELAY_MS);
    });

    return () => {
      clearTimer();
      unsubscribe();

      const state = useStudioStore.getState();
      if (state.playbackHold === "settings") state.setPlaybackHold(null);
    };
  }, [video]);
}
