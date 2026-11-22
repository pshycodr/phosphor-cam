import type { StudioSource } from "../media/types";

function isBlobUrl(url: string) {
  return url.startsWith("blob:");
}

export function revokeSourceUrl(source: StudioSource | null) {
  if (source?.url && isBlobUrl(source.url)) URL.revokeObjectURL(source.url);
}
