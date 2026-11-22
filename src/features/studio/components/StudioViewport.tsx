import { memo, useState } from "react";

import { isVideoSource } from "../media/types";
import { useVideoPlayback } from "../media/useVideoPlayback";
import { useStudioStore } from "../store/studioStore";
import TransportBar from "./TransportBar";
import { useRendererSwipe } from "./viewport/useRendererSwipe";
import { useStudioController } from "./viewport/useStudioController";
import { useViewportGestures } from "./viewport/useViewportGestures";
import {
  CompareBadge,
  RendererHint,
  ZoomControls,
} from "./viewport/ViewportOverlays";

function StudioViewport() {
  const { containerRef, mountCanvas, controller } = useStudioController();
  const { hint, step } = useRendererSwipe();
  const { zoom, pan, isPanning, cursor, handlers } = useViewportGestures(step);

  const [videoHost, setVideoHost] = useState<HTMLDivElement | null>(null);
  const source = useStudioStore((s) => s.source);
  const isComparing = useStudioStore((s) => s.isComparing);

  const isVideo = source?.kind === "video";
  const video = useVideoPlayback(
    isVideoSource(source) ? source : null,
    controller,
    videoHost
  );

  const dock = "var(--editor-dock-h, 0px)";

  return (
    <div
      ref={containerRef}
      {...handlers}
      style={{
        paddingBottom: isVideo ? `calc(${dock} + 3.5rem)` : dock,
      }}
      className={`relative flex h-full w-full flex-1 items-center justify-center overflow-hidden bg-[radial-gradient(circle_at_center,#141715_0%,#080908_72%)] select-none ${cursor}`}
    >
      <div
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transition: isPanning ? "none" : "transform 150ms var(--ease-out)",
        }}
        className="relative flex items-center justify-center"
      >
        <div
          ref={mountCanvas}
          style={{ opacity: isComparing ? 0 : 1 }}
          className="crossfade relative flex items-center justify-center"
        />

        {isVideo && (
          <div
            ref={setVideoHost}
            style={{ opacity: isComparing ? 1 : 0 }}
            className="crossfade pointer-events-none absolute inset-0 flex items-center justify-center"
          />
        )}

        {source?.kind === "image" && (
          <img
            src={source.url}
            alt="Original"
            draggable={false}
            style={{ opacity: isComparing ? 1 : 0 }}
            className="crossfade pointer-events-none absolute inset-0 m-auto max-h-full max-w-full object-contain"
          />
        )}
      </div>

      {isComparing && <CompareBadge />}
      <RendererHint hint={hint} />

      <ZoomControls
        bottom={isVideo ? `calc(${dock} + 4.5rem)` : `calc(${dock} + 1rem)`}
      />

      {isVideo && <TransportBar video={video} />}
    </div>
  );
}

export default memo(StudioViewport);
