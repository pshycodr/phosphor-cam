import { useEffect, useState } from "react";

/** Mirrors the element's currentTime into React while it plays or seeks. */
export function useTransportTime(
  video: HTMLVideoElement | null,
  isPlaying: boolean
) {
  const [time, setTime] = useState(0);

  useEffect(() => {
    if (!video) return;

    const sync = () => setTime(video.currentTime);
    sync();

    video.addEventListener("timeupdate", sync);
    video.addEventListener("seeked", sync);
    video.addEventListener("loadedmetadata", sync);
    video.addEventListener("emptied", sync);

    const interval = isPlaying ? window.setInterval(sync, 100) : undefined;

    return () => {
      video.removeEventListener("timeupdate", sync);
      video.removeEventListener("seeked", sync);
      video.removeEventListener("loadedmetadata", sync);
      video.removeEventListener("emptied", sync);
      if (interval) window.clearInterval(interval);
    };
  }, [video, isPlaying]);

  return [time, setTime] as const;
}
