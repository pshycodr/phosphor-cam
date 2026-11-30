export const CONTAINERS = [
  { key: "mp4", label: "MP4" },
  { key: "webm", label: "WebM" },
] as const;

export const SIZES = [
  { key: "720", label: "720p" },
  { key: "1080", label: "1080p" },
  { key: "source", label: "Original" },
] as const;

export const RATES = [
  { key: "source", label: "Original" },
  { key: "30", label: "30 fps" },
  { key: "24", label: "24 fps" },
] as const;

export const AUDIO = [
  { key: "keep", label: "Keep" },
  { key: "mute", label: "Mute" },
] as const;

export type SizeKey = (typeof SIZES)[number]["key"];
export type RateKey = (typeof RATES)[number]["key"];

export function formatBytes(bytes: number) {
  if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(1)} GB`;
  if (bytes >= 1e6) return `${Math.round(bytes / 1e6)} MB`;
  return `${Math.max(1, Math.round(bytes / 1e3))} KB`;
}
