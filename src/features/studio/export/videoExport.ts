import { AudioCarryError } from "./audio";
import { isCanceled } from "./cancel";
import { canUseStageB } from "./capabilities";
import { getVideoOutputBox } from "./output";
import { exportStageA } from "./stageA";
import { exportStageB } from "./stageB";
import type { VideoExportOptions, VideoExportResult } from "./types";

export { getVideoExportCapabilities } from "./capabilities";
export { isCanceled } from "./cancel";
export { estimateVideoSize, getVideoOutputBox } from "./output";
export type {
  VideoContainer,
  VideoExportCapabilities,
  VideoExportOptions,
  VideoExportResult,
  VideoExportStage,
  VideoFps,
} from "./types";

const EMPTY_EXPORT =
  "The export produced an empty file. Try a smaller output size or another format.";

/**
 * Export the current Studio render as a video. Uses the offline WebCodecs path
 * when the browser can encode the chosen format, otherwise MediaRecorder.
 */
export async function exportVideo(
  options: VideoExportOptions
): Promise<VideoExportResult> {
  const box = getVideoOutputBox(options.source, options.maxEdge);
  let result: VideoExportResult | null = null;

  if (await canUseStageB(options, box)) {
    try {
      result = await exportStageB(options, box);
    } catch (err) {
      if (isCanceled(err) || err instanceof AudioCarryError) throw err;
      // Setup failures (an unsupported profile, a codec quirk) fall back to the
      // real-time recorder so the user still gets a file.
      console.warn("[Studio] Offline export failed, trying MediaRecorder", err);
      if (options.signal.aborted) throw err;
      options.onProgress(0);
      options.onStage("rendering");
    }
  }

  if (!result) {
    // MediaRecorder writes Opus into an MP4, which many players reject, so an
    // MP4 with audio is only offered when the offline encoder could carry it.
    if (options.keepAudio && options.container === "mp4") {
      throw new AudioCarryError();
    }
    result = await exportStageA(options, box);
  }

  if (result.blob.size === 0) throw new Error(EMPTY_EXPORT);

  return result;
}
