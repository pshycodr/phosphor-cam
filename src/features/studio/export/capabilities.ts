import {
  ALL_FORMATS,
  BlobSource,
  Input,
  canEncodeAudio,
  canEncodeVideo,
  type AudioCodec,
} from "mediabunny";

import type { Size } from "@/shared/types";

import { canCarryAudio } from "./audio";
import { AUDIO_CODEC, MIME_CANDIDATES, VIDEO_CODEC } from "./constants";
import type {
  VideoContainer,
  VideoExportCapabilities,
  VideoExportOptions,
} from "./types";

export function hasWebCodecs() {
  return (
    typeof VideoEncoder !== "undefined" &&
    typeof VideoDecoder !== "undefined" &&
    typeof VideoFrame !== "undefined"
  );
}

export function pickRecorderMime(container: VideoContainer): string | null {
  if (typeof MediaRecorder === "undefined") return null;
  return (
    MIME_CANDIDATES[container].find((mime) =>
      MediaRecorder.isTypeSupported(mime)
    ) ?? null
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

/**
 * Audio is fine when the source packets already match the target codec
 * (passthrough), so an unencodable codec like AAC in Chromium is not a
 * blocker for an MP4 whose audio is already AAC.
 */
async function audioIsCarriable(file: File, codec: AudioCodec) {
  const input = new Input({
    source: new BlobSource(file),
    formats: ALL_FORMATS,
  });

  try {
    return await canCarryAudio(input, codec);
  } catch {
    return false;
  } finally {
    input.dispose();
  }
}

export async function canUseStageB(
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
      ? audioIsCarriable(options.source.file, audioCodec)
      : Promise.resolve(true),
  ]);

  return videoOk && audioOk;
}
