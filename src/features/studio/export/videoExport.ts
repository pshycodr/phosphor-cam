import {
  ALL_FORMATS,
  AudioSampleSink,
  AudioSampleSource,
  BlobSource,
  BufferTarget,
  EncodedAudioPacketSource,
  EncodedPacketSink,
  Input,
  Mp4OutputFormat,
  Output,
  Quality,
  StreamTarget,
  VideoSample,
  VideoSampleSink,
  VideoSampleSource,
  WebMOutputFormat,
  canEncodeAudio,
  canEncodeVideo,
  type AudioCodec,
  type VideoCodec,
} from "mediabunny";

import type { AsciiSettings, Size } from "@/shared/types";

import type { LoadedVideoSource } from "../media/types";
import type { StudioWorkerController } from "../worker/StudioWorkerController";

export type VideoContainer = "mp4" | "webm";
export type VideoFps = "source" | 30 | 24;

export interface VideoExportOptions {
  source: LoadedVideoSource;
  settings: AsciiSettings;
  container: VideoContainer;
  fps: VideoFps;
  keepAudio: boolean;
  /** Long-edge cap in pixels. */
  maxEdge: number;
  controller: StudioWorkerController;
  onProgress: (value: number) => void;
  onStage: (stage: "rendering" | "encoding" | "saving") => void;
  signal: AbortSignal;
}

export interface VideoExportResult {
  blob: Blob;
  extension: string;
}

export interface VideoExportCapabilities {
  mp4: boolean;
  webm: boolean;
  /** True when the WebCodecs offline path is available. */
  webCodecs: boolean;
}

const MIME_CANDIDATES: Record<VideoContainer, string[]> = {
  mp4: ["video/mp4;codecs=avc1.42E01E", "video/mp4;codecs=avc1", "video/mp4"],
  webm: ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"],
};

const VIDEO_CODEC: Record<VideoContainer, VideoCodec> = {
  mp4: "avc",
  webm: "vp9",
};

const AUDIO_CODEC: Record<VideoContainer, AudioCodec> = {
  mp4: "aac",
  webm: "opus",
};

export function isCanceled(err: unknown): boolean {
  return err instanceof DOMException && err.name === "AbortError";
}

function throwIfCanceled(signal: AbortSignal) {
  if (signal.aborted) throw new DOMException("Export canceled", "AbortError");
}

function hasWebCodecs() {
  return (
    typeof VideoEncoder !== "undefined" &&
    typeof VideoDecoder !== "undefined" &&
    typeof VideoFrame !== "undefined"
  );
}

export async function getVideoExportCapabilities(): Promise<VideoExportCapabilities> {
  const canRecord = (mime: string) =>
    typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(mime);

  const webCodecs = hasWebCodecs();

  const [avc, vp9, aac, opus] = webCodecs
    ? await Promise.all([
        canEncodeVideo("avc", { width: 1280, height: 720 }).catch(() => false),
        canEncodeVideo("vp9", { width: 1280, height: 720 }).catch(() => false),
        canEncodeAudio("aac").catch(() => false),
        canEncodeAudio("opus").catch(() => false),
      ])
    : [false, false, false, false];

  return {
    mp4: MIME_CANDIDATES.mp4.some(canRecord) || (avc && aac),
    webm: MIME_CANDIDATES.webm.some(canRecord) || (vp9 && opus),
    webCodecs,
  };
}

/** Long-edge cap, rounded to even pixels for H.264 compatibility. */
export function getVideoOutputBox(
  source: LoadedVideoSource,
  maxEdge: number
): Size {
  const longEdge = Math.max(source.nativeWidth, source.nativeHeight);
  const scale = Math.min(1, maxEdge / longEdge);
  const even = (value: number) => Math.max(2, Math.floor(value / 2) * 2);

  return {
    width: even(source.nativeWidth * scale),
    height: even(source.nativeHeight * scale),
  };
}

function estimateBitrate(width: number, height: number, fps: number) {
  return Math.min(24e6, Math.max(3e6, Math.round(width * height * fps * 0.11)));
}

/** Rough output size in bytes, used for the pre-export warning only. */
export function estimateVideoSize(
  source: LoadedVideoSource,
  maxEdge: number,
  fps: VideoFps
): number {
  const box = getVideoOutputBox(source, maxEdge);
  const rate = fps === "source" ? (source.frameRate ?? 30) : fps;
  return (estimateBitrate(box.width, box.height, rate) / 8) * source.duration;
}

function frameStep(fps: VideoFps): number {
  return fps === "source" ? 0 : 1 / fps;
}

function pickRecorderMime(container: VideoContainer): string | null {
  if (typeof MediaRecorder === "undefined") return null;
  return (
    MIME_CANDIDATES[container].find((mime) =>
      MediaRecorder.isTypeSupported(mime)
    ) ?? null
  );
}

async function canUseStageB(
  options: VideoExportOptions,
  box: Size
): Promise<boolean> {
  if (!hasWebCodecs() || !options.source.file) return false;

  const videoCodec = VIDEO_CODEC[options.container];
  const audioCodec = AUDIO_CODEC[options.container];
  const fps = options.fps === "source" ? 30 : options.fps;

  const [videoOk, audioOk] = await Promise.all([
    canEncodeVideo(videoCodec, {
      width: box.width,
      height: box.height,
      frameRate: fps,
    }).catch(() => false),
    options.keepAudio
      ? canEncodeAudio(audioCodec).catch(() => false)
      : Promise.resolve(true),
  ]);

  return videoOk && audioOk;
}

async function createTarget(
  fileName: string,
  mimeType: string
): Promise<{
  target: BufferTarget | StreamTarget;
  finish: () => Promise<Blob>;
}> {
  if (typeof navigator !== "undefined" && navigator.storage?.getDirectory) {
    try {
      const root = await navigator.storage.getDirectory();
      const handle = await root.getFileHandle(fileName, { create: true });
      const writable = await handle.createWritable();

      return {
        target: new StreamTarget(
          writable as unknown as WritableStream<
            import("mediabunny").StreamTargetChunk
          >
        ),
        finish: async () => {
          const file = await handle.getFile();
          await root.removeEntry(fileName).catch(() => undefined);
          return file;
        },
      };
    } catch (err) {
      console.warn(
        "[Studio] OPFS export unavailable, buffering in memory",
        err
      );
    }
  }

  const target = new BufferTarget();
  return {
    target,
    finish: async () => {
      if (!target.buffer) throw new Error("The export produced no data");
      return new Blob([target.buffer], { type: mimeType });
    },
  };
}

function baseName(name: string) {
  return name.replace(/\.[^/.]+$/, "");
}

function outputFileName(source: LoadedVideoSource, extension: string) {
  return `${baseName(source.name) || "phosphor-video"}-phosphor-${Date.now()}.${extension}`;
}

/**
 * Stage B: decode, render and encode offline with WebCodecs through
 * mediabunny. Frame-exact, faster than real time, cancellable, and written to
 * disk incrementally when the Origin Private File System is available.
 */
async function exportStageB(
  options: VideoExportOptions,
  box: Size
): Promise<VideoExportResult> {
  const { source, settings, container, fps, keepAudio, controller } = options;
  const { signal, onProgress, onStage } = options;

  if (!source.file) {
    throw new Error(
      "The bundled sample can't be re-encoded. Open a local video file to export."
    );
  }

  const videoCodec = VIDEO_CODEC[container];
  const audioCodec = AUDIO_CODEC[container];
  const extension = container === "mp4" ? "mp4" : "webm";
  const fileName = outputFileName(source, extension);

  const input = new Input({
    source: new BlobSource(source.file),
    formats: ALL_FORMATS,
  });

  let output: Output | null = null;

  try {
    onStage("rendering");

    const videoTrack = await input.getPrimaryVideoTrack();
    if (!videoTrack) throw new Error("This file has no video track.");
    if (!(await videoTrack.canDecode())) {
      throw new Error(
        "This browser can't decode this video's codec. Try an H.264 MP4 or a WebM file."
      );
    }

    const start = await input.getFirstTimestamp();
    const duration = Math.max(0, source.duration);
    const end = start + duration;

    const { target, finish } = await createTarget(
      fileName,
      `video/${extension}`
    );
    const format =
      container === "mp4"
        ? new Mp4OutputFormat({ fastStart: false })
        : new WebMOutputFormat();

    output = new Output({ format, target });

    const fpsHint = fps === "source" ? undefined : fps;
    const videoSource = new VideoSampleSource({
      codec: videoCodec,
      quality: new Quality({
        bitrate: estimateBitrate(box.width, box.height, fpsHint ?? 30),
      }),
      keyFrameInterval: 2,
    });

    output.addVideoTrack(videoSource, { frameRate: fpsHint });

    // Audio: passthrough when the codecs already match, otherwise re-encode.
    let audioSource: AudioSampleSource | EncodedAudioPacketSource | null = null;
    let audioTrack: Awaited<ReturnType<Input["getPrimaryAudioTrack"]>> = null;

    if (keepAudio) {
      audioTrack = await input.getPrimaryAudioTrack();

      if (audioTrack) {
        const sourceAudioCodec = await audioTrack.getCodec();
        if (sourceAudioCodec === audioCodec) {
          audioSource = new EncodedAudioPacketSource(audioCodec);
        } else if (
          (await audioTrack.canDecode()) &&
          (await canEncodeAudio(audioCodec))
        ) {
          audioSource = new AudioSampleSource({
            codec: audioCodec,
            quality: new Quality({ bitrate: 128e3 }),
          });
        } else {
          throw new Error(
            "This browser can't carry the audio track into this format. Choose Mute and export again."
          );
        }

        if (audioSource) output.addAudioTrack(audioSource);
      }
    }

    await output.start();
    throwIfCanceled(signal);

    const staging = new OffscreenCanvas(box.width, box.height);
    const stagingCtx = staging.getContext("2d", { alpha: false });
    if (!stagingCtx) throw new Error("Could not create the export canvas");

    let outW = box.width;
    let outH = box.height;
    let sized = false;

    const sink = new VideoSampleSink(videoTrack);
    const step = frameStep(fps);
    let nextTick = 0;
    let index = 0;
    // let lastRelative = 0;

    for await (const sample of sink.samples(start, end)) {
      if (signal.aborted) {
        sample.close();
        throw new DOMException("Export canceled", "AbortError");
      }

      const relative = sample.timestamp - start;
      // lastRelative = relative;

      if (step > 0 && relative + 1e-4 < nextTick) {
        sample.close();
        continue;
      }

      // Rotation lives in the container, not in the VideoFrame, so rotated
      // clips are drawn through mediabunny before entering the renderer.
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
      const frameDuration =
        step > 0 ? step : Math.max(sampleDuration, 1 / 1000);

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
        duration > 0
          ? Math.min(0.88, Math.max(0, relative / duration) * 0.88)
          : 0
      );
    }

    if (!sized) throw new Error("No video frames could be decoded.");
    if (index === 0) {
      throw new Error("This video has no readable frames.");
    }

    onStage("encoding");

    if (audioSource && audioTrack) {
      if (audioSource instanceof EncodedAudioPacketSource) {
        const packets = new EncodedPacketSink(audioTrack);
        for await (const packet of packets.packets()) {
          throwIfCanceled(signal);
          await audioSource.add(
            packet.clone({ timestamp: packet.timestamp - start })
          );
        }
      } else {
        const samples = new AudioSampleSink(audioTrack);
        for await (const sample of samples.samples(start, end)) {
          throwIfCanceled(signal);
          sample.setTimestamp(sample.timestamp - start);
          try {
            await audioSource.add(sample);
          } finally {
            sample.close();
          }
        }
      }
    }

    onProgress(0.95);
    onStage("saving");

    await output.finalize();
    output = null;

    const blob = await finish();
    onProgress(1);

    return { blob, extension };
  } finally {
    if (output) await output.cancel().catch(() => undefined);
    input.dispose();
  }
}

function waitForMetadata(video: HTMLVideoElement): Promise<void> {
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      video.removeEventListener("loadedmetadata", onLoaded);
      video.removeEventListener("error", onError);
    };
    const onLoaded = () => {
      cleanup();
      resolve();
    };
    const onError = () => {
      cleanup();
      reject(new Error("This video could not be opened for export."));
    };
    video.addEventListener("loadedmetadata", onLoaded);
    video.addEventListener("error", onError);
    video.load();
  });
}

function waitForSeek(video: HTMLVideoElement): Promise<void> {
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      video.removeEventListener("seeked", onSeeked);
      video.removeEventListener("error", onError);
    };
    const onSeeked = () => {
      cleanup();
      resolve();
    };
    const onError = () => {
      cleanup();
      reject(new Error("This video could not be prepared for export."));
    };
    video.addEventListener("seeked", onSeeked);
    video.addEventListener("error", onError);
  });
}

/**
 * Stage A: real-time recording of the rendered canvas with MediaRecorder.
 * Used when WebCodecs cannot encode the requested format.
 */
async function exportStageA(
  options: VideoExportOptions,
  box: Size
): Promise<VideoExportResult> {
  const { source, settings, container, fps, keepAudio, controller } = options;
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

  onStage("rendering");

  const video = document.createElement("video");
  video.src = source.url;
  video.muted = !keepAudio;
  video.loop = false;
  video.playsInline = true;
  video.preload = "auto";
  video.crossOrigin = "anonymous";

  const cleanup: Array<() => void> = [];
  let audioContext: AudioContext | null = null;
  let recorder: MediaRecorder | null = null;

  try {
    await waitForMetadata(video);
    video.currentTime = 0;
    if (video.currentTime !== 0) await waitForSeek(video);

    const canvas = document.createElement("canvas");
    canvas.width = box.width;
    canvas.height = box.height;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) throw new Error("Could not create the export canvas");

    const stream = canvas.captureStream(0);
    const track = stream.getVideoTracks()[0] as MediaStreamTrack & {
      requestFrame?: () => void;
    };

    if (keepAudio) {
      const AudioContextClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioContextClass) {
        throw new Error(
          "This browser can't capture audio. Choose Mute and export again."
        );
      }

      try {
        audioContext = new AudioContextClass();
        await audioContext.resume();
        const node = audioContext.createMediaElementSource(video);
        const destination = audioContext.createMediaStreamDestination();
        node.connect(destination);
        const audioTrack = destination.stream.getAudioTracks()[0];
        if (audioTrack) stream.addTrack(audioTrack);
      } catch (err) {
        console.warn("[Studio] Audio capture failed", err);
        throw new Error(
          "This browser can't capture the video's audio. Choose Mute and export again."
        );
      }
    }

    const chunks: Blob[] = [];
    recorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: estimateBitrate(
        box.width,
        box.height,
        fps === "source" ? 30 : fps
      ),
    });
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };
    const stopped = new Promise<void>((resolve, reject) => {
      recorder!.onstop = () => resolve();
      recorder!.onerror = () => reject(new Error("Video recording failed."));
    });

    const abortPromise = new Promise<never>((_, reject) => {
      const onAbort = () =>
        reject(new DOMException("Export canceled", "AbortError"));
      signal.addEventListener("abort", onAbort, { once: true });
      cleanup.push(() => signal.removeEventListener("abort", onAbort));
    });

    let sized = false;
    let inFlight = false;

    const pump = async () => {
      if (inFlight || video.readyState < 2) return;
      inFlight = true;
      try {
        const frame = new VideoFrame(video, {
          timestamp: Math.round(video.currentTime * 1e6),
        });
        const bitmap = await controller.renderVideoFrame(
          frame,
          video.videoWidth,
          video.videoHeight,
          video.currentTime,
          settings,
          box
        );

        if (!sized) {
          canvas.width = Math.max(2, bitmap.width & ~1);
          canvas.height = Math.max(2, bitmap.height & ~1);
          sized = true;
        }

        ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        bitmap.close();
        track.requestFrame?.();

        const duration = Math.max(source.duration, 0.001);
        onProgress(Math.min(0.95, (video.currentTime / duration) * 0.95));
      } catch (err) {
        console.error("[Studio] Stage A frame failed", err);
      } finally {
        inFlight = false;
      }
    };

    const onVideoFrame = () => {
      if (signal.aborted) return;
      void pump();
      video.requestVideoFrameCallback(onVideoFrame);
    };

    const ended = new Promise<void>((resolve) => {
      const onEnded = () => resolve();
      video.addEventListener("ended", onEnded, { once: true });
      cleanup.push(() => video.removeEventListener("ended", onEnded));
    });

    if (typeof video.requestVideoFrameCallback === "function") {
      video.requestVideoFrameCallback(onVideoFrame);
    } else {
      const interval = window.setInterval(() => void pump(), 1000 / 30);
      cleanup.push(() => window.clearInterval(interval));
    }

    recorder.start(1000);
    await video.play();

    await Promise.race([ended, abortPromise]);
    throwIfCanceled(signal);

    onStage("encoding");
    recorder.stop();
    await stopped;
    onProgress(0.98);

    onStage("saving");
    const blob = new Blob(chunks, { type: mimeType });
    onProgress(1);

    return { blob, extension };
  } finally {
    cleanup.forEach((fn) => fn());
    if (recorder && recorder.state !== "inactive") recorder.stop();
    video.pause();
    video.removeAttribute("src");
    video.load();
    if (audioContext) await audioContext.close().catch(() => undefined);
  }
}

/**
 * Export the current Studio render as a video. Uses the offline WebCodecs path
 * when the browser can encode the chosen format, otherwise MediaRecorder.
 */
export async function exportVideo(
  options: VideoExportOptions
): Promise<VideoExportResult> {
  const box = getVideoOutputBox(options.source, options.maxEdge);

  if (await canUseStageB(options, box)) {
    try {
      return await exportStageB(options, box);
    } catch (err) {
      if (isCanceled(err)) throw err;
      // Setup failures (an unsupported profile, a codec quirk) fall back to the
      // real-time recorder so the user still gets a file.
      console.warn("[Studio] Offline export failed, trying MediaRecorder", err);
      if (options.signal.aborted) throw err;
      options.onProgress(0);
      options.onStage("rendering");
    }
  }

  return exportStageA(options, box);
}
