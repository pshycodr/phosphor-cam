import { useCallback, useEffect, useMemo, useRef } from "react";

import { useStudioStore } from "../store/studioStore";
import type { StudioWorkerController } from "../worker/StudioWorkerController";
import type { LoadedVideoSource } from "./types";

const FALLBACK_FPS = 30;

function describeVideoError(video: HTMLVideoElement): string {
  switch (video.error?.code) {
    case MediaError.MEDIA_ERR_ABORTED:
      return "Video playback was aborted.";
    case MediaError.MEDIA_ERR_NETWORK:
      return "The video could not be read. Check the file and try again.";
    case MediaError.MEDIA_ERR_DECODE:
      return "This video could not be decoded. Its codec may not be supported by this browser.";
    case MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED:
      return "This video format or codec is not supported by this browser. Try an H.264 MP4 or a WebM file.";
    default:
      return "This video could not be played.";
  }
}

/**
 * Owns the hidden video element for a Studio video source, feeds its frames to
 * the worker, and mirrors the store's transport state onto it.
 *
 * Only one frame is in flight at a time: if the worker is still rendering when
 * the next frame arrives, that frame is dropped rather than queued.
 */
export function useVideoPlayback(
  source: LoadedVideoSource | null,
  controller: StudioWorkerController | null,
  host: HTMLElement | null
) {
  const inFlight = useRef(false);
  const active = useRef(true);

  // A detached element per source; attached and released by the effect below.
  const video = useMemo(() => {
    if (!source) return null;
    const element = document.createElement("video");
    element.muted = true;
    element.loop = false;
    element.playsInline = true;
    element.preload = "auto";
    element.crossOrigin = "anonymous";
    element.className =
      "crossfade pointer-events-none absolute inset-0 m-auto max-h-full max-w-full object-contain";
    element.setAttribute("aria-hidden", "true");
    return element;
  }, [source]);

  const isPlaying = useStudioStore((s) => s.isPlaying);
  const isMuted = useStudioStore((s) => s.isMuted);
  const isLooping = useStudioStore((s) => s.isLooping);
  const setIsPlaying = useStudioStore((s) => s.setIsPlaying);
  const setVideoError = useStudioStore((s) => s.setVideoError);

  const sendFrame = useCallback(
    async (element: HTMLVideoElement) => {
      if (!controller || inFlight.current) return;
      if (element.readyState < 2 || element.videoWidth <= 0) return;

      inFlight.current = true;
      try {
        let frame: ImageBitmap | VideoFrame;
        try {
          frame =
            typeof VideoFrame === "function"
              ? new VideoFrame(element, {
                  timestamp: Math.round(element.currentTime * 1e6),
                })
              : await createImageBitmap(element);
        } catch {
          frame = await createImageBitmap(element);
        }

        if (!active.current) {
          frame.close();
          return;
        }

        await controller.setFrame(
          frame,
          element.videoWidth,
          element.videoHeight,
          element.currentTime
        );
      } catch (err) {
        console.error("[Studio] Could not send video frame", err);
      } finally {
        inFlight.current = false;
      }
    },
    [controller]
  );

  // Load the source and release the element when it is replaced or unmounted.
  useEffect(() => {
    if (!video || !source) return;

    active.current = true;
    video.src = source.url;

    return () => {
      active.current = false;
      inFlight.current = false;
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
    if (!isPlaying) {
      video.pause();
      return;
    }

    const onFailure = () => {
      setVideoError("Playback could not start.");
      setIsPlaying(false);
    };
    void video.play().catch(onFailure);
  }, [video, isPlaying, setIsPlaying, setVideoError]);

  // Element events -> store.
  useEffect(() => {
    if (!video) return;

    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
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

  // Frame pump. requestVideoFrameCallback fires once per presented frame and
  // naturally stops when paused; rAF is the fallback for browsers without it.
  useEffect(() => {
    if (!video || !controller) return;

    let cancelled = false;
    let rvfcHandle = 0;
    let rafHandle = 0;
    let lastTime = -1;

    const pump = () => {
      if (cancelled || document.hidden) return;
      if (video.readyState >= 2 && video.currentTime !== lastTime) {
        lastTime = video.currentTime;
        void sendFrame(video);
      }
    };

    if (typeof video.requestVideoFrameCallback === "function") {
      const onVideoFrame = () => {
        if (cancelled) return;
        pump();
        rvfcHandle = video.requestVideoFrameCallback(onVideoFrame);
      };
      rvfcHandle = video.requestVideoFrameCallback(onVideoFrame);
    } else {
      let last = 0;
      const onAnimationFrame = (now: number) => {
        if (cancelled) return;
        if (now - last >= 1000 / FALLBACK_FPS) {
          last = now;
          pump();
        }
        if (!video.paused) rafHandle = requestAnimationFrame(onAnimationFrame);
      };
      const start = () => {
        cancelAnimationFrame(rafHandle);
        rafHandle = requestAnimationFrame(onAnimationFrame);
      };
      video.addEventListener("play", start);
      video.addEventListener("seeked", pump);
      start();

      return () => {
        cancelled = true;
        cancelAnimationFrame(rafHandle);
        video.removeEventListener("play", start);
        video.removeEventListener("seeked", pump);
      };
    }

    return () => {
      cancelled = true;
      if (rvfcHandle) video.cancelVideoFrameCallback?.(rvfcHandle);
    };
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
