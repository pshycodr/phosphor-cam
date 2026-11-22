import { useEffect, useState } from "react";

import { Pause, Play, Repeat, Volume2, VolumeX } from "lucide-react";

import { Range } from "@/shared/ui/controls";

import { formatTimecode } from "../media/videoSource";
import { useStudioStore } from "../store/studioStore";

function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return Boolean(
    target.closest(
      'input, textarea, select, [contenteditable="true"], [role="textbox"]'
    )
  );
}

/**
 * A quiet transport strip, not a timeline: play, scrub, timecode, loop, mute.
 * Trim and cuts live outside Studio's scope.
 */
function TransportBar({ video }: { video: HTMLVideoElement | null }) {
  const source = useStudioStore((s) => s.source);
  const isPlaying = useStudioStore((s) => s.isPlaying);
  const isMuted = useStudioStore((s) => s.isMuted);
  const isLooping = useStudioStore((s) => s.isLooping);
  const videoError = useStudioStore((s) => s.videoError);
  const setIsPlaying = useStudioStore((s) => s.setIsPlaying);
  const setIsMuted = useStudioStore((s) => s.setIsMuted);
  const setIsLooping = useStudioStore((s) => s.setIsLooping);

  const [time, setTime] = useState(0);

  const duration = source?.kind === "video" ? source.duration : 0;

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

  // Space toggles playback unless the user is typing or focused on a control.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.defaultPrevented) return;
      if (isTypingTarget(e.target)) return;
      if (
        e.target instanceof HTMLElement &&
        e.target.closest("button, a, [role='button']")
      ) {
        return;
      }

      e.preventDefault();
      const state = useStudioStore.getState();
      if (state.source?.kind !== "video" || state.isExporting) return;
      state.setIsPlaying(!state.isPlaying);
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  if (!video || source?.kind !== "video") return null;

  const togglePlay = () => setIsPlaying(!isPlaying);

  const seek = (value: number) => {
    const next = Math.min(duration, Math.max(0, value));
    video.currentTime = next;
    setTime(next);
  };

  return (
    <div
      style={{ bottom: "var(--editor-dock-h, 0px)" }}
      onMouseDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
      onTouchEnd={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      className="absolute inset-x-0 z-20 border-t border-line/70 bg-ink-2/85 pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] backdrop-blur-md"
    >
      {videoError && (
        <p
          role="status"
          className="border-b border-alert/30 bg-alert/10 px-4 py-1.5 text-center text-[10px] leading-relaxed text-alert"
        >
          {videoError}
        </p>
      )}

      <div className="mx-auto flex h-14 w-full max-w-3xl items-center gap-1.5 px-2 sm:gap-2 sm:px-4">
        <button
          type="button"
          onClick={togglePlay}
          aria-label={isPlaying ? "Pause video" : "Play video"}
          className="press flex size-11 shrink-0 items-center justify-center rounded-full text-paper hover:bg-ink-3"
        >
          {isPlaying ? (
            <Pause size={16} fill="currentColor" aria-hidden="true" />
          ) : (
            <Play size={16} fill="currentColor" aria-hidden="true" />
          )}
        </button>

        <span className="w-[54px] shrink-0 text-right font-mono text-[10px] text-paper tabular-nums sm:w-auto sm:text-left">
          {formatTimecode(time)}
        </span>

        <Range
          min={0}
          max={Math.max(duration, 0.001)}
          step={0.05}
          value={Math.min(time, duration)}
          onChange={(e) => seek(Number(e.target.value))}
          aria-label="Video position"
          aria-valuetext={`${formatTimecode(time)} of ${formatTimecode(duration)}`}
          className="min-w-0 flex-1"
        />

        <span className="hidden w-[54px] shrink-0 font-mono text-[10px] text-faint tabular-nums sm:block">
          {formatTimecode(duration)}
        </span>

        <button
          type="button"
          onClick={() => setIsLooping(!isLooping)}
          aria-pressed={isLooping}
          aria-label="Loop video"
          title="Loop"
          className={`press flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-ink-3 ${
            isLooping ? "text-signal" : "text-faint"
          }`}
        >
          <Repeat size={15} aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => setIsMuted(!isMuted)}
          aria-pressed={!isMuted}
          aria-label={isMuted ? "Unmute video" : "Mute video"}
          title={isMuted ? "Unmute" : "Mute"}
          className={`press flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-ink-3 ${
            isMuted ? "text-faint" : "text-paper"
          }`}
        >
          {isMuted ? (
            <VolumeX size={15} aria-hidden="true" />
          ) : (
            <Volume2 size={15} aria-hidden="true" />
          )}
        </button>
      </div>
    </div>
  );
}

export default TransportBar;
