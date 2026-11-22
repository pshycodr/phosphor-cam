import {
  VideoSample,
  VideoSampleSink,
  type Input,
  type VideoSampleSource,
} from "mediabunny";

import type { AsciiSettings, Size } from "@/shared/types";

import type { StudioWorkerController } from "../worker/StudioWorkerController";
import { frameStep } from "./output";
import type { VideoFps } from "./types";

type VideoTrack = NonNullable<
  Awaited<ReturnType<Input["getPrimaryVideoTrack"]>>
>;

interface RenderFramesOptions {
  controller: StudioWorkerController;
  settings: AsciiSettings;
  fps: VideoFps;
  box: Size;
  start: number;
  end: number;
  duration: number;
  signal: AbortSignal;
  onProgress: (value: number) => void;
  videoSource: VideoSampleSource;
  track: VideoTrack;
}

/**
 * Decode, render and encode frames one at a time. Nothing is queued, so a
 * long clip never accumulates decoded frames in memory.
 */
export async function renderFrames(options: RenderFramesOptions) {
  const { controller, settings, fps, box, start, end, duration } = options;
  const { signal, onProgress, videoSource } = options;

  const sink = new VideoSampleSink(options.track);
  const staging = new OffscreenCanvas(box.width, box.height);
  const stagingCtx = staging.getContext("2d", { alpha: false });
  if (!stagingCtx) throw new Error("Could not create the export canvas");

  const step = frameStep(fps);
  let nextTick = 0;
  let index = 0;
  let outW = box.width;
  let outH = box.height;
  let sized = false;

  for await (const sample of sink.samples(start, end)) {
    if (signal.aborted) {
      sample.close();
      throw new DOMException("Export canceled", "AbortError");
    }

    const relative = sample.timestamp - start;
    if (step > 0 && relative + 1e-4 < nextTick) {
      sample.close();
      continue;
    }

    // Rotation lives in the container, not in the VideoFrame, so rotated clips
    // are drawn through mediabunny before entering the renderer.
    let frame: VideoFrame | ImageBitmap;
    if (sample.rotation === 0 && sample.flip === false) {
      frame = sample.toVideoFrame();
    } else {
      const rotated = new OffscreenCanvas(
        sample.displayWidth,
        sample.displayHeight
      );
      const rctx = rotated.getContext("2d", { alpha: false });
      if (!rctx) throw new Error("Could not rotate the video frame");
      sample.drawWithFit(rctx, { fit: "fill" });
      frame = rotated.transferToImageBitmap();
    }

    let bitmap: ImageBitmap | null = null;
    const sampleDuration = sample.duration;
    try {
      bitmap = await controller.renderVideoFrame(
        frame,
        sample.displayWidth,
        sample.displayHeight,
        relative,
        settings,
        box
      );
    } finally {
      sample.close();
    }

    if (!sized) {
      outW = Math.max(2, bitmap.width & ~1);
      outH = Math.max(2, bitmap.height & ~1);
      if (staging.width !== outW || staging.height !== outH) {
        staging.width = outW;
        staging.height = outH;
      }
      sized = true;
    }

    stagingCtx.drawImage(bitmap, 0, 0, outW, outH);
    bitmap.close();

    const timestamp = step > 0 ? index * step : relative;
    const frameDuration = step > 0 ? step : Math.max(sampleDuration, 1 / 1000);

    const videoSample = new VideoSample(staging, {
      timestamp,
      duration: frameDuration,
    });

    try {
      await videoSource.add(videoSample);
    } finally {
      videoSample.close();
    }

    index++;
    nextTick = relative + step;
    onProgress(
      duration > 0 ? Math.min(0.88, Math.max(0, relative / duration) * 0.88) : 0
    );
  }

  if (!sized) throw new Error("No video frames could be decoded.");
  if (index === 0) throw new Error("This video has no readable frames.");

  return { width: outW, height: outH, count: index };
}
