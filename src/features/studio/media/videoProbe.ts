const METADATA_TIMEOUT = 15_000;
const DECODE_TIMEOUT = 8_000;

export interface VideoWithAudioHints extends HTMLVideoElement {
  mozHasAudio?: boolean;
  webkitAudioDecodedByteCount?: number;
  audioTracks?: { length: number };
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

export function waitForMetadata(video: HTMLVideoElement): Promise<void> {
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

export async function verifyDecodable(
  video: HTMLVideoElement,
  duration: number
) {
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

export function detectAudio(video: VideoWithAudioHints): boolean | null {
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
