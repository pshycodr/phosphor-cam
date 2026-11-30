import type { Size } from "@/shared/types";

import { throwIfCanceled } from "./cancel";
import { pickRecorderMime } from "./capabilities";
import { captureAudio } from "./captureAudio";
import { waitForMetadata, waitForSeek } from "./mediaElement";
import { estimateBitrate } from "./output";
import { recordStage } from "./recordStage";
import type { VideoExportOptions, VideoExportResult } from "./types";

/** Off-screen but still rendered, so the decoder keeps producing frames. */
const OFFSCREEN_STYLE =
  "position:fixed;left:-10000px;top:0;width:2px;height:2px;";

/**
 * Stage A: real-time recording of the rendered canvas with MediaRecorder.
 * Used when WebCodecs cannot encode the requested format.
 */
export async function exportStageA(
  options: VideoExportOptions,
  box: Size
): Promise<VideoExportResult> {
  const { source, container, fps, keepAudio, controller } = options;
  const { signal, onProgress, onStage } = options;

  const mimeType = pickRecorderMime(container);
  if (!mimeType) {
    throw new Error(
      `This browser can't record ${container.toUpperCase()}. Try ${
        container === "mp4" ? "WebM" : "MP4"
      } instead.`
    );
  }

  const extension = mimeType.includes("mp4") ? "mp4" : "webm";
  const sourceFps = source.frameRate ?? 30;
  const fpsHint = fps === "source" ? sourceFps : fps;

  onStage("rendering");

  const video = document.createElement("video");
  video.src = source.url;
  video.muted = !keepAudio;
  video.loop = false;
  video.playsInline = true;
  video.preload = "auto";
  video.crossOrigin = "anonymous";
  video.setAttribute("style", OFFSCREEN_STYLE);
  document.body.appendChild(video);

  let audioContext: AudioContext | null = null;

  try {
    await waitForMetadata(video);
    video.currentTime = 0;
    if (video.currentTime !== 0) await waitForSeek(video);

    const canvas = document.createElement("canvas");
    canvas.width = box.width;
    canvas.height = box.height;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) throw new Error("Could not create the export canvas");

    let stream = canvas.captureStream(0);
    let track = stream.getVideoTracks()[0] as
      | (MediaStreamTrack & { requestFrame?: () => void })
      | undefined;

    // Without manual frame requests the stream has to sample on its own.
    if (!track?.requestFrame) {
      stream.getTracks().forEach((t) => t.stop());
      stream = canvas.captureStream(fpsHint);
      track = stream.getVideoTracks()[0] as
        | (MediaStreamTrack & { requestFrame?: () => void })
        | undefined;
    }
    if (!track) throw new Error("This browser can't record a canvas stream.");

    if (keepAudio) audioContext = await captureAudio(video, stream);

    const recorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: estimateBitrate(box.width, box.height, fpsHint),
    });

    const blob = await recordStage({
      recorder,
      canvas,
      ctx,
      track,
      video,
      controller,
      settings: options.settings,
      duration: source.duration,
      box,
      signal,
      onProgress,
      onStage,
    });

    throwIfCanceled(signal);
    if (blob.size === 0) {
      throw new Error(
        "The recorder produced no data. Try another format or a smaller size."
      );
    }

    onProgress(0.98);
    onStage("saving");
    onProgress(1);

    return { blob, extension };
  } finally {
    video.pause();
    video.removeAttribute("src");
    video.load();
    video.remove();
    if (audioContext) await audioContext.close().catch(() => undefined);
  }
}
