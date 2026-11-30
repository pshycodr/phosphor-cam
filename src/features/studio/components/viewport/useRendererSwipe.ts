import { useEffect, useRef, useState } from "react";

import { RENDER_MODES } from "@/shared/constants/settings";

import { useStudioStore } from "../../store/studioStore";

export interface RendererHint {
  text: string;
  id: number;
}

/** Steps through render modes and shows a short transient label. */
export function useRendererSwipe() {
  const [hint, setHint] = useState<RendererHint | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const step = (direction: 1 | -1) => {
    const { settings, updateSettings } = useStudioStore.getState();
    const index = RENDER_MODES.findIndex(
      (mode) => mode.key === settings.renderMode
    );
    const next =
      RENDER_MODES[
        (index + direction + RENDER_MODES.length) % RENDER_MODES.length
      ];

    updateSettings({ renderMode: next.key });
    setHint((prev) => ({ text: next.label, id: (prev?.id ?? 0) + 1 }));
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setHint(null), 1100);
  };

  return { hint, step };
}
