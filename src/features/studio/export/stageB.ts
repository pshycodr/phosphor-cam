import {
  Mp4OutputFormat,
  Output,
  Quality,
  VideoSampleSource,
  WebMOutputFormat,
} from "mediabunny";

import type { Size } from "@/shared/types";

import { addAudioTrack, writeAudio } from "./audio";
import { throwIfCanceled } from "./cancel";
import { AUDIO_CODEC, VIDEO_CODEC } from "./constants";
import { openVideoInput } from "./input";
import { estimateBitrate } from "./output";
import { renderFrames } from "./renderFrames";
import { createTarget } from "./target";
import type { VideoExportOptions, VideoExportResult } from "./types";

/** The clip plays in the browser but WebCodecs can't decode it offline. */
export class SourceDecodeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SourceDecodeError";
  }
}

/**
 * Stage B: decode, render and encode offline with WebCodecs through
 * mediabunny. Frame-exact, faster than real time, cancellable, and written to
 * disk incrementally when the Origin Private File System is available.
 */
export async function exportStageB(
  options: VideoExportOptions,
  box: Size
): Promise<VideoExportResult> {
  const { source, container, fps, keepAudio, controller } = options;
  const { signal, onProgress, onStage } = options;

  const extension = container === "mp4" ? "mp4" : "webm";
  const input = await openVideoInput(source);

  let output: Output | null = null;

  try {
    onStage("rendering");

    const track = await input.getPrimaryVideoTrack();
    if (!track) throw new Error("This file has no video track.");
    if (!(await track.canDecode())) {
      throw new SourceDecodeError(
        "This browser can't decode this video's codec offline. Try an H.264 MP4 or a WebM file."
      );
    }

    const start = await input.getFirstTimestamp();
    const duration = Math.max(0, source.duration);
    const end = start + duration;

    const { target, finish } = await createTarget(`video/${extension}`);
    const format =
      container === "mp4"
        ? new Mp4OutputFormat({ fastStart: false })
        : new WebMOutputFormat();

    output = new Output({ format, target });

    const rate = fps === "source" ? (source.frameRate ?? 30) : fps;
    const fpsHint = fps === "source" ? undefined : fps;
    const videoSource = new VideoSampleSource({
      codec: VIDEO_CODEC[container],
      quality: new Quality({
        bitrate: estimateBitrate(box.width, box.height, rate),
      }),
      keyFrameInterval: 2,
    });
    output.addVideoTrack(videoSource, { frameRate: fpsHint });

    const audio = keepAudio
      ? await addAudioTrack(input, output, AUDIO_CODEC[container])
      : null;

    await output.start();
    throwIfCanceled(signal);

    await renderFrames({
      controller,
      settings: options.settings,
      fps,
      box,
      start,
      end,
      duration,
      signal,
      onProgress,
      videoSource,
      track,
    });

    onStage("encoding");

    if (audio) await writeAudio(audio, start, end, signal);

    onProgress(0.95);
    onStage("saving");

    await output.finalize();
    output = null;

    const blob = await finish();
    if (blob.size === 0) {
      throw new Error("The encoder produced no data.");
    }
    onProgress(1);

    return { blob, extension };
  } finally {
    if (output) await output.cancel().catch(() => undefined);
    input.dispose();
  }
}
