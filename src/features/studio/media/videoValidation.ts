/** Largest file Studio will try to open. Bigger clips belong in a real editor. */
export const MAX_VIDEO_BYTES = 512 * 1024 * 1024;

const VIDEO_EXTENSIONS = /\.(mp4|m4v|mov|webm|ogv|ogg|avi|mkv)$/i;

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
