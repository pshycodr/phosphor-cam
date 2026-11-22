export const CONTAINERS = [
  { key: "mp4", label: "MP4" },
  { key: "webm", label: "WEBM" },
] as const;

export const SIZES = [
  { key: "720", label: "720p" },
  { key: "1080", label: "1080p" },
  { key: "source", label: "Source" },
] as const;

export const RATES = [
  { key: "source", label: "Source" },
  { key: "30", label: "30" },
  { key: "24", label: "24" },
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
