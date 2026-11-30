import { useEffect } from "react";

import { useStudioStore } from "../store/studioStore";
import { describeVideoError } from "./videoElement";

/** Mirrors element play/pause/error events back into the store. */
export function useVideoElementEvents(
  video: HTMLVideoElement | null,
  sendFrame: (element: HTMLVideoElement) => Promise<void>
) {
  const setIsPlaying = useStudioStore((s) => s.setIsPlaying);
  const setVideoError = useStudioStore((s) => s.setVideoError);

  useEffect(() => {
    if (!video) return;

    const onPlay = () => setIsPlaying(true);
    const onPause = () => {
      if (!useStudioStore.getState().playbackHold) setIsPlaying(false);
      if (video.isConnected) void sendFrame(video);
    };
    const onEnded = () => setIsPlaying(false);
    const onError = () => {
      setVideoError(describeVideoError(video));
      setIsPlaying(false);
    };
    const onSeeked = () => void sendFrame(video);
    const onLoadedData = () => void sendFrame(video);

    video.addEventListener("play", onPlay);
    video.addEventListener("pause", onPause);
    video.addEventListener("ended", onEnded);
    video.addEventListener("error", onError);
    video.addEventListener("seeked", onSeeked);
    video.addEventListener("loadeddata", onLoadedData);

    return () => {
      video.removeEventListener("play", onPlay);
      video.removeEventListener("pause", onPause);
      video.removeEventListener("ended", onEnded);
      video.removeEventListener("error", onError);
      video.removeEventListener("seeked", onSeeked);
      video.removeEventListener("loadeddata", onLoadedData);
    };
  }, [video, sendFrame, setIsPlaying, setVideoError]);
}
