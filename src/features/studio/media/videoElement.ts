export function createVideoElement() {
  const element = document.createElement("video");
  element.muted = true;
  element.loop = false;
  element.playsInline = true;
  element.preload = "auto";
  element.crossOrigin = "anonymous";
  element.className =
    "crossfade pointer-events-none absolute inset-0 m-auto max-h-full max-w-full object-contain";
  element.setAttribute("aria-hidden", "true");
  return element;
}

export function describeVideoError(video: HTMLVideoElement): string {
  switch (video.error?.code) {
    case MediaError.MEDIA_ERR_ABORTED:
      return "Video playback was aborted.";
    case MediaError.MEDIA_ERR_NETWORK:
      return "The video could not be read. Check the file and try again.";
    case MediaError.MEDIA_ERR_DECODE:
      return "This video could not be decoded. Its codec may not be supported by this browser.";
    case MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED:
      return "This video format or codec is not supported by this browser. Try an H.264 MP4 or a WebM file.";
    default:
      return "This video could not be played.";
  }
}
