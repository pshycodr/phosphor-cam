import { useCallback, useRef, useState } from "react";
import toast from "react-hot-toast";

import { saveVideo } from "@/features/cam/utils/saveVideo";
import { isNative } from "@/shared/utils/isNative";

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

export interface VideoExportFile {
  url: string;
  fileName: string;
  size: number;
}

function fileNameFor(source: LoadedVideoSource, extension: string) {
  const base = source.name.replace(/\.[^/.]+$/, "") || "phosphor-video";
  return `${base}-phosphor-${Date.now()}.${extension}`;
}

/**
 * Runs a video export with the current settings snapshot and store progress.
 * Native saves straight to storage; the web hands back a file the user can
 * save with a real click, which browsers require for large downloads.
 */
export function useVideoExport(onDone: () => void) {
  const [file, setFile] = useState<VideoExportFile | null>(null);
  const fileRef = useRef<VideoExportFile | null>(null);

  const clear = useCallback(() => {
    const current = fileRef.current;
    fileRef.current = null;
    setFile(null);
    if (current) {
      window.setTimeout(() => URL.revokeObjectURL(current.url), 60_000);
    }
  }, []);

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
      state.setPlaybackHold("export");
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

        const fileName = fileNameFor(source, result.extension);

        if (isNative()) {
          await saveVideo(result.blob, fileName);
          toast.success("Video exported and saved!");
          onDone();
          return;
        }

        const next: VideoExportFile = {
          url: URL.createObjectURL(result.blob),
          fileName,
          size: result.blob.size,
        };
        fileRef.current = next;
        setFile(next);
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
        if (useStudioStore.getState().playbackHold === "export") {
          useStudioStore.getState().setPlaybackHold(null);
        }
      }
    },
    [onDone]
  );

  return { run, file, clear };
}
