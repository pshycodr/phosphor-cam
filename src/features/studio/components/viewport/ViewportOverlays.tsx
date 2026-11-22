import { ZoomIn, ZoomOut } from "lucide-react";

import { useStudioStore } from "../../store/studioStore";
import type { RendererHint as Hint } from "./useRendererSwipe";

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 4;

const clampZoom = (zoom: number) =>
  Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));

export function RendererHint({ hint }: { hint: Hint | null }) {
  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="pointer-events-none absolute top-4 right-4 z-20"
    >
      {hint && (
        <span
          key={hint.id}
          className="pop-in inline-flex rounded-full border border-line/80 bg-ink-2/90 px-3 py-1.5 font-mono text-[10px] font-medium tracking-[0.18em] text-signal uppercase shadow-[0_12px_30px_rgba(0,0,0,0.4)] backdrop-blur-md"
        >
          {hint.text}
        </span>
      )}
    </div>
  );
}

export function CompareBadge() {
  return (
    <span className="pointer-events-none absolute top-4 left-4 flex items-center gap-2 rounded-full border border-line/80 bg-ink-2/85 px-2.5 py-1 font-mono text-[9px] tracking-[0.16em] text-muted uppercase backdrop-blur-md">
      <span aria-hidden="true" className="size-1.5 rounded-full bg-signal" />
      Original
    </span>
  );
}

export function ZoomControls({ bottom }: { bottom: string }) {
  const zoom = useStudioStore((s) => s.zoom);
  const setZoom = useStudioStore((s) => s.setZoom);
  const resetZoomAndPan = useStudioStore((s) => s.resetZoomAndPan);

  return (
    <div
      className="absolute left-4 z-20 flex items-center rounded-full border border-line/80 bg-ink-2/85 text-muted backdrop-blur-md"
      style={{ bottom }}
    >
      <button
        type="button"
        onClick={() => setZoom((z) => clampZoom(z - 0.25))}
        aria-label="Zoom out"
        className="press flex size-9 items-center justify-center rounded-full hover:text-paper"
      >
        <ZoomOut size={14} aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={resetZoomAndPan}
        title="Reset zoom"
        className="w-12 text-center font-mono text-[10px] text-paper tabular-nums hover:text-signal"
      >
        {Math.round(zoom * 100)}%
      </button>
      <button
        type="button"
        onClick={() => setZoom((z) => clampZoom(z + 0.25))}
        aria-label="Zoom in"
        className="press flex size-9 items-center justify-center rounded-full hover:text-paper"
      >
        <ZoomIn size={14} aria-hidden="true" />
      </button>
    </div>
  );
}
