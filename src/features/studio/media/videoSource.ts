import { ALL_FORMATS, BlobSource, Input } from "mediabunny";

import type { LoadedVideoSource } from "./types";
import {
  detectAudio,
  verifyDecodable,
  waitForMetadata,
  type VideoWithAudioHints,
} from "./videoProbe";
import { getStudioVideoSize } from "./videoSize";

export {
  isVideoFile,
  MAX_VIDEO_BYTES,
  validateVideoFile,
} from "./videoValidation";
export { getStudioVideoSize } from "./videoSize";
export { clampTime, formatTimecode } from "./videoTimecode";

interface FileProbe {
  frameRate: number | null;
  hasAudio: boolean | null;
}

/** Read the packet rate and audio presence without decoding any frames. */
async function probeFile(file: File): Promise<FileProbe> {
  const input = new Input({
    source: new BlobSource(file),
    formats: ALL_FORMATS,
  });

  try {
    const track = await input.getPrimaryVideoTrack();
    const rate = track
      ? await track
          .computePacketStats(300)
          .then((stats) => stats.averagePacketRate)
          .catch(() => null)
      : null;
    const audio = await input
      .getPrimaryAudioTrack()
      .then((audioTrack) => audioTrack !== null)
      .catch(() => null);

    return {
      frameRate:
        rate && Number.isFinite(rate) && rate > 0 && rate <= 240
          ? Math.round(rate * 100) / 100
          : null,
      hasAudio: audio,
    };
  } catch {
    return { frameRate: null, hasAudio: null };
  } finally {
    input.dispose();
  }
}

/**
 * Probe a video before it enters the store. Resolves with the working size,
 * duration and the object URL the viewport will play. Throws a user-facing
 * message when the file can't be decoded.
 */
export async function loadStudioVideo(file: File): Promise<LoadedVideoSource> {
  const url = URL.createObjectURL(file);
  const name = file.name;
  const video = document.createElement("video") as VideoWithAudioHints;

  video.preload = "metadata";
  video.muted = true;
  video.playsInline = true;
  video.crossOrigin = "anonymous";
  video.src = url;

  try {
    await waitForMetadata(video);

    const naturalWidth = video.videoWidth;
    const naturalHeight = video.videoHeight;
    if (naturalWidth <= 0 || naturalHeight <= 0) {
      throw new Error(
        "This video has no picture this browser can decode. Try an H.264 MP4 or a WebM file."
      );
    }

    const duration = video.duration;
    if (!Number.isFinite(duration) || duration <= 0) {
      throw new Error("This video's duration could not be read.");
    }

    await verifyDecodable(video, duration);
    const target = getStudioVideoSize(naturalWidth, naturalHeight);
    const probe = await probeFile(file);

    return {
      kind: "video",
      file,
      url,
      name,
      width: target.width,
      height: target.height,
      aspectRatio: target.width / target.height,
      duration,
      nativeWidth: naturalWidth,
      nativeHeight: naturalHeight,
      frameRate: probe.frameRate,
      hasAudio: probe.hasAudio ?? detectAudio(video),
      rotation: 0,
    };
  } catch (err) {
    URL.revokeObjectURL(url);
    throw err;
  } finally {
    video.pause();
    video.removeAttribute("src");
    video.load();
  }
}
