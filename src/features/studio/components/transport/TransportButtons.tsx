import { Pause, Play, Repeat, Volume2, VolumeX } from "lucide-react";

import { useStudioStore } from "../../store/studioStore";

const BUTTON =
  "press flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-ink-3";

export function PlayButton() {
  const isPlaying = useStudioStore((s) => s.isPlaying);
  const setIsPlaying = useStudioStore((s) => s.setIsPlaying);

  return (
    <button
      type="button"
      onClick={() => setIsPlaying(!isPlaying)}
      aria-label={isPlaying ? "Pause video" : "Play video"}
      className={`${BUTTON} text-paper`}
    >
      {isPlaying ? (
        <Pause size={16} fill="currentColor" aria-hidden="true" />
      ) : (
        <Play size={16} fill="currentColor" aria-hidden="true" />
      )}
    </button>
  );
}

export function LoopButton() {
  const isLooping = useStudioStore((s) => s.isLooping);
  const setIsLooping = useStudioStore((s) => s.setIsLooping);

  return (
    <button
      type="button"
      onClick={() => setIsLooping(!isLooping)}
      aria-pressed={isLooping}
      aria-label="Loop video"
      title="Loop"
      className={`${BUTTON} ${isLooping ? "text-signal" : "text-faint"}`}
    >
      <Repeat size={15} aria-hidden="true" />
    </button>
  );
}

export function MuteButton() {
  const isMuted = useStudioStore((s) => s.isMuted);
  const setIsMuted = useStudioStore((s) => s.setIsMuted);

  return (
    <button
      type="button"
      onClick={() => setIsMuted(!isMuted)}
      aria-pressed={!isMuted}
      aria-label={isMuted ? "Unmute video" : "Mute video"}
      title={isMuted ? "Unmute" : "Mute"}
      className={`${BUTTON} ${isMuted ? "text-faint" : "text-paper"}`}
    >
      {isMuted ? (
        <VolumeX size={15} aria-hidden="true" />
      ) : (
        <Volume2 size={15} aria-hidden="true" />
      )}
    </button>
  );
}
