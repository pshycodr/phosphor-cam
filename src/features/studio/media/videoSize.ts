const MAX_VIDEO_EDGE_DESKTOP = 1080;
const MAX_VIDEO_EDGE_MOBILE = 720;

interface NavigatorWithMemory extends Navigator {
  deviceMemory?: number;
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
