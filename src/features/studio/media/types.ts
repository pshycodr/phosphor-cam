export type VideoRotation = 0 | 90 | 180 | 270;

interface LoadedSourceBase {
  file: File | null;
  url: string;
  name: string;
  /** Working width in pixels, after the Studio source cap. */
  width: number;
  /** Working height in pixels, after the Studio source cap. */
  height: number;
  aspectRatio: number;
}

export interface LoadedImageSource extends LoadedSourceBase {
  kind: "image";
}

export interface LoadedVideoSource extends LoadedSourceBase {
  kind: "video";
  duration: number;
  /** Pixel dimensions of the file, before the Studio working cap. */
  nativeWidth: number;
  nativeHeight: number;
  /** Average source frame rate when it can be measured. */
  frameRate: number | null;
  /** `null` when the browser does not expose audio-track information. */
  hasAudio: boolean | null;
  rotation: VideoRotation;
  /** True for the bundled sample, so the UI can label it. */
  isSample?: boolean;
}

export type StudioSource = LoadedImageSource | LoadedVideoSource;

export function isVideoSource(
  source: StudioSource | null
): source is LoadedVideoSource {
  return source?.kind === "video";
}
