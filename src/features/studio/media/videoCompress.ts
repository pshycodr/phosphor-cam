import {
  ALL_FORMATS,
  BlobSource,
  BufferTarget,
  Conversion,
  Input,
  Mp4OutputFormat,
  Output,
  QUALITY_MEDIUM,
  WebMOutputFormat,
  canEncodeAudio,
  canEncodeVideo,
  type AudioCodec,
  type VideoCodec,
} from "mediabunny";

import type { Size } from "@/shared/types";

import { getStudioVideoSize } from "./videoSize";

export interface CompressedVideo {
  file: File;
  width: number;
  height: number;
}

export interface CompressVideoOptions {
  onProgress?: (value: number) => void;
}

interface Candidate {
  container: "mp4" | "webm";
  video: VideoCodec;
  audio: AudioCodec;
}

const CANDIDATES: Candidate[] = [
  { container: "mp4", video: "avc", audio: "aac" },
  { container: "webm", video: "vp9", audio: "opus" },
  { container: "webm", video: "vp8", audio: "opus" },
];

async function pickCandidate(size: Size, sourceAudio: AudioCodec | null) {
  for (const candidate of CANDIDATES) {
    const videoOk = await canEncodeVideo(candidate.video, {
      width: size.width,
      height: size.height,
    }).catch(() => false);
    if (!videoOk) continue;

    if (sourceAudio && sourceAudio !== candidate.audio) {
      const audioOk = await canEncodeAudio(candidate.audio).catch(() => false);
      if (!audioOk) continue;
    }

    return candidate;
  }

  return null;
}

/**
 * Re-encode an upload at the Studio working size before it is loaded. Keeping
 * one bounded copy in memory is what makes 4K phone clips preview and export
 * smoothly; the source frame rate and audio are kept.
 */
export async function compressStudioVideo(
  file: File,
  options: CompressVideoOptions = {}
): Promise<CompressedVideo | null> {
  let input: Input | null = null;

  try {
    input = new Input({
      source: new BlobSource(file),
      formats: ALL_FORMATS,
    });

    const track = await input.getPrimaryVideoTrack();
    if (!track) return null;
    if (!(await track.canDecode())) return null;

    const displayWidth = await track.getDisplayWidth();
    const displayHeight = await track.getDisplayHeight();
    const size = getStudioVideoSize(displayWidth, displayHeight);
    const target = new BufferTarget();
    const audioTrack = await input.getPrimaryAudioTrack();
    const sourceAudio = audioTrack ? await audioTrack.getCodec() : null;
    const candidate = await pickCandidate(size, sourceAudio);
    if (!candidate) return null;

    const conversion = await Conversion.init({
      input,
      output: new Output({
        format:
          candidate.container === "mp4"
            ? new Mp4OutputFormat()
            : new WebMOutputFormat(),
        target,
      }),
      video: {
        width: size.width,
        height: size.height,
        fit: "contain",
        quality: QUALITY_MEDIUM,
        forceTranscode: true,
      },
      audio: { codec: candidate.audio },
      showWarnings: false,
    });

    if (!conversion.isValid) return null;

    conversion.onProgress = (progress) => options.onProgress?.(progress);
    await conversion.execute();

    if (!target.buffer) return null;

    const extension = candidate.container;
    const name = `${file.name.replace(/\.[^/.]+$/, "") || "clip"}.${extension}`;
    const compressed = new File([target.buffer], name, {
      type: extension === "mp4" ? "video/mp4" : "video/webm",
    });

    if (compressed.size >= file.size) return null;

    return { file: compressed, width: size.width, height: size.height };
  } catch (err) {
    console.warn("[Studio] Video compression skipped", err);
    return null;
  } finally {
    input?.dispose();
  }
}
