import { useCallback } from "react";
import toast from "react-hot-toast";

import { saveVideo } from "@/features/cam/utils/saveVideo";

import {
  exportVideo,
  isCanceled,
  type VideoContainer,
  type VideoFps,
} from "../../../export/videoExport";
import type { LoadedVideoSource } from "../../../media/types";
import { useStudioStore } from "../../../store/studioStore";

export interface VideoExportRequest {
  container: VideoContainer;
  maxEdge: number;
  fps: VideoFps;
  keepAudio: boolean;
}

function fileNameFor(source: LoadedVideoSource, extension: string) {
  const base = source.name.replace(/\.[^/.]+$/, "") || "phosphor-video";
  return `${base}-phosphor-${Date.now()}.${extension}`;
}

/** Runs a video export with the current settings snapshot and store progress. */
export function useVideoExport(onDone: () => void) {
  const run = useCallback(
    async (request: VideoExportRequest) => {
      const state = useStudioStore.getState();
      const source = state.source;
      const controller = state.workerController;

      if (source?.kind !== "video") return;
      if (!controller?.isReady()) {
        toast.error("The renderer is still starting. Try again in a moment.");
        return;
      }

      const abort = new AbortController();
      state.setIsExporting(true);
      state.setExportCancel(() => abort.abort());

      try {
        const result = await exportVideo({
          source,
          settings: state.settings,
          controller,
          container: request.container,
          maxEdge: request.maxEdge,
          fps: request.fps,
          keepAudio: request.keepAudio,
          signal: abort.signal,
          onProgress: state.setExportProgress,
          onStage: state.setExportStage,
        });

        await saveVideo(result.blob, fileNameFor(source, result.extension));
        toast.success("Video exported and saved!");
        onDone();
      } catch (err) {
        if (isCanceled(err)) {
          toast("Export canceled");
          return;
        }

        console.error("Video export error", err);
        toast.error(
          err instanceof Error ? err.message : "Failed to export video"
        );
      } finally {
        state.setIsExporting(false);
      }
    },
    [onDone]
  );

  return run;
}
