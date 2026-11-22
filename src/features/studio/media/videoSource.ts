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

export interface LoadVideoOptions {
  isSample?: boolean;
  /** Display name for the source. Defaults to the file name. */
  name?: string;
}

/**
 * Probe a video before it enters the store. Resolves with the working size,
 * duration and the object URL the viewport will play. Throws a user-facing
 * message when the file can't be decoded.
 */
export async function loadStudioVideo(
  input: File | string,
  options: LoadVideoOptions = {}
): Promise<LoadedVideoSource> {
  const isFile = typeof input !== "string";
  const url = isFile ? URL.createObjectURL(input) : input;
  const name = options.name ?? (isFile ? input.name : "Sample clip");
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

    return {
      kind: "video",
      file: isFile ? input : null,
      url,
      name,
      width: target.width,
      height: target.height,
      aspectRatio: target.width / target.height,
      duration,
      nativeWidth: naturalWidth,
      nativeHeight: naturalHeight,
      frameRate: null,
      hasAudio: detectAudio(video),
      rotation: 0,
      isSample: options.isSample,
    };
  } catch (err) {
    if (isFile) URL.revokeObjectURL(url);
    throw err;
  } finally {
    video.pause();
    video.removeAttribute("src");
    video.load();
  }
}

/** Pick a bundled sample the current browser can actually decode. */
export function getSampleVideoUrl(): string {
  const probe = document.createElement("video");
  if (probe.canPlayType('video/webm;codecs="vp9"')) {
    return "/studio/sample-video.webm";
  }
  if (probe.canPlayType("video/webm")) return "/studio/sample-video.webm";
  return "/studio/sample-video.mp4";
}
