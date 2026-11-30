/** Bits per second for a rendered video, kept inside a sane range. */
export function estimateVideoBitrate(
  width: number,
  height: number,
  fps: number
) {
  return Math.min(24e6, Math.max(3e6, Math.round(width * height * fps * 0.11)));
}
