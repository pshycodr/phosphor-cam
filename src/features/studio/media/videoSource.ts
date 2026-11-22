import type { LoadedVideoSource } from "./types";

/** Largest file Studio will try to open. Bigger clips belong in a real editor. */
export const MAX_VIDEO_BYTES = 512 * 1024 * 1024;

const MAX_VIDEO_EDGE_DESKTOP = 1080;
const MAX_VIDEO_EDGE_MOBILE = 720;
const METADATA_TIMEOUT = 15_000;
const DECODE_TIMEOUT = 8_000;

const VIDEO_EXTENSIONS = /\.(mp4|m4v|mov|webm|ogv|ogg|avi|mkv)$/i;

interface VideoWithAudioHints extends HTMLVideoElement {
  mozHasAudio?: boolean;
  webkitAudioDecodedByteCount?: number;
  audioTracks?: { length: number };
}

interface NavigatorWithMemory extends Navigator {
  deviceMemory?: number;
}

export function isVideoFile(file: File): boolean {
  return (
    file.type.startsWith("video/") || VIDEO_EXTENSIONS.test(file.name ?? "")
  );
}

export function validateVideoFile(file: File): string | null {
  if (file.size === 0) return "That file is empty.";
  if (file.size > MAX_VIDEO_BYTES) {
    return "That video is larger than 512 MB. Use a shorter or smaller clip.";
  }
  return null;
}

function isLowMemoryPhone(): boolean {
  if (typeof window === "undefined") return false;
  const narrow = window.matchMedia("(max-width: 767px)").matches;
  const memory = (navigator as NavigatorWithMemory).deviceMemory;
  return narrow || (typeof memory === "number" && memory <= 4);
}

/** Bound the working frame the same way photos are bounded to 1600 px. */
export function getStudioVideoSize(
  width: number,
  height: number
): { width: number; height: number } {
  if (width <= 0 || height <= 0) return { width: 1, height: 1 };

  const edgeCap = isLowMemoryPhone()
    ? MAX_VIDEO_EDGE_MOBILE
    : MAX_VIDEO_EDGE_DESKTOP;
  const scale = Math.min(1, edgeCap / Math.max(width, height));

  return {
    width: Math.max(2, Math.round(width * scale)),
    height: Math.max(2, Math.round(height * scale)),
  };
}

function describeVideoError(video: HTMLVideoElement): string {
  switch (video.error?.code) {
    case MediaError.MEDIA_ERR_ABORTED:
      return "Video loading was aborted.";
    case MediaError.MEDIA_ERR_NETWORK:
      return "The video could not be read. Check the file and try again.";
    case MediaError.MEDIA_ERR_DECODE:
      return "This video could not be decoded. Its codec may not be supported by this browser.";
    case MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED:
      return "This video format or codec is not supported by this browser. Try an H.264 MP4 or a WebM file.";
    default:
      return "This video could not be opened.";
  }
}

function waitForMetadata(video: HTMLVideoElement): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      cleanup();
      reject(new Error("Reading the video timed out."));
    }, METADATA_TIMEOUT);

    const cleanup = () => {
      window.clearTimeout(timer);
      video.removeEventListener("loadedmetadata", onLoaded);
      video.removeEventListener("error", onError);
    };

    const onLoaded = () => {
      cleanup();
      resolve();
    };

    const onError = () => {
      cleanup();
      reject(new Error(describeVideoError(video)));
    };

    video.addEventListener("loadedmetadata", onLoaded);
    video.addEventListener("error", onError);
    video.load();
  });
}

function seekTo(video: HTMLVideoElement, time: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      cleanup();
      reject(new Error("The video did not respond while seeking."));
    }, DECODE_TIMEOUT);

    const cleanup = () => {
      window.clearTimeout(timer);
      video.removeEventListener("seeked", onSeeked);
      video.removeEventListener("error", onError);
    };

    const onSeeked = () => {
      cleanup();
      resolve();
    };

    const onError = () => {
      cleanup();
      reject(new Error(describeVideoError(video)));
    };

    video.addEventListener("seeked", onSeeked);
    video.addEventListener("error", onError);
    video.currentTime = time;
  });
}

async function verifyDecodable(video: HTMLVideoElement, duration: number) {
  const probeTime =
    Number.isFinite(duration) && duration > 0 ? Math.min(0.1, duration / 2) : 0;

  if (probeTime > 0) await seekTo(video, probeTime);

  try {
    const bitmap = await createImageBitmap(video);
    bitmap.close();
  } catch {
    throw new Error(
      "This video's codec can't be decoded here. iPhone HEVC/MOV files often fail in Chromium or Android WebView; try an H.264 MP4 or a WebM file."
    );
  }
}

function detectAudio(video: VideoWithAudioHints): boolean | null {
  if (typeof video.mozHasAudio === "boolean") return video.mozHasAudio;
  if (
    typeof video.webkitAudioDecodedByteCount === "number" &&
    video.webkitAudioDecodedByteCount > 0
  ) {
    return true;
  }
  if (video.audioTracks) return video.audioTracks.length > 0;
  return null;
}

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

/** `mm:ss.d`, or `h:mm:ss.d` for clips over an hour. Tabular in the UI. */
export function formatTimecode(seconds: number): string {
  const safe = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
  const total = Math.floor(safe);
  const tenths = Math.floor((safe - total) * 10);
  const secs = total % 60;
  const mins = Math.floor(total / 60) % 60;
  const hours = Math.floor(total / 3600);

  const ss = String(secs).padStart(2, "0");
  const mm = String(mins).padStart(2, "0");

  return hours > 0 ? `${hours}:${mm}:${ss}.${tenths}` : `${mm}:${ss}.${tenths}`;
}

export function clampTime(time: number, duration: number): number {
  if (!Number.isFinite(duration) || duration <= 0) return 0;
  return Math.min(duration, Math.max(0, time));
}
