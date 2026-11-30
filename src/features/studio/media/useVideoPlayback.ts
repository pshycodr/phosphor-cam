import { useEffect, useMemo } from "react";

import { useStudioStore } from "../store/studioStore";
import type { StudioWorkerController } from "../worker/StudioWorkerController";
import type { LoadedVideoSource } from "./types";
import { useSettingsPlaybackHold } from "./useSettingsPlaybackHold";
import { useVideoElementEvents } from "./useVideoElementEvents";
import { useVideoFramePump } from "./useVideoFramePump";
import { useVideoFrameSender } from "./useVideoFrameSender";
import { createVideoElement } from "./videoElement";

/**
 * Owns the hidden video element for a Studio video source, feeds its frames to
 * the worker, and mirrors the store's transport state onto it.
 */
export function useVideoPlayback(
  source: LoadedVideoSource | null,
  controller: StudioWorkerController | null,
  host: HTMLElement | null
) {
  // A detached element per source; attached and released by the effects below.
  const video = useMemo(() => (source ? createVideoElement() : null), [source]);

  const isPlaying = useStudioStore((s) => s.isPlaying);
  const isMuted = useStudioStore((s) => s.isMuted);
  const isLooping = useStudioStore((s) => s.isLooping);
  const playbackHold = useStudioStore((s) => s.playbackHold);
  const setIsPlaying = useStudioStore((s) => s.setIsPlaying);
  const setVideoError = useStudioStore((s) => s.setVideoError);

  const sendFrame = useVideoFrameSender(controller);
  useVideoElementEvents(video, sendFrame);
  useVideoFramePump(video, controller, sendFrame);
  useSettingsPlaybackHold(video);

  // Load the source and release the element when it is replaced or unmounted.
  useEffect(() => {
    if (!video || !source) return;

    video.src = source.url;

    return () => {
      video.pause();
      video.removeAttribute("src");
      video.load();
      video.remove();
    };
  }, [video, source]);

  // Keep the compare overlay mounted in the viewport.
  useEffect(() => {
    if (!video || !host) return;
    host.appendChild(video);
    return () => {
      if (video.parentElement === host) host.removeChild(video);
    };
  }, [video, host]);

  // Transport state -> element.
  useEffect(() => {
    if (!video) return;
    video.muted = isMuted;
    video.loop = isLooping;
  }, [video, isMuted, isLooping]);

  useEffect(() => {
    if (!video) return;
    if (!isPlaying || playbackHold) {
      video.pause();
      return;
    }

    const onFailure = () => {
      setVideoError("Playback could not start.");
      setIsPlaying(false);
    };
    void video.play().catch(onFailure);
  }, [video, isPlaying, playbackHold, setIsPlaying, setVideoError]);

  // Show the first frame even when the clip is paused and the controller was
  // created after the media finished loading.
  useEffect(() => {
    if (!video || !controller) return;
    if (video.readyState >= 2) void sendFrame(video);
    else {
      const onReady = () => void sendFrame(video);
      video.addEventListener("loadeddata", onReady);
      return () => video.removeEventListener("loadeddata", onReady);
    }
  }, [video, controller, sendFrame]);

  // Pause when the tab is hidden, and refresh the frame on return.
  useEffect(() => {
    const onVisibility = () => {
      if (!video) return;
      if (document.hidden) {
        if (!video.paused) {
          video.pause();
          setIsPlaying(false);
        }
      } else if (video.readyState >= 2) {
        void sendFrame(video);
      }
    };

    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [video, sendFrame, setIsPlaying]);

  return video;
}
