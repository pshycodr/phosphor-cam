import { useStudioStore } from "../store/studioStore";
import {
  LoopButton,
  MuteButton,
  PlayButton,
} from "./transport/TransportButtons";
import { TransportScrubber } from "./transport/TransportScrubber";
import { useSpacePlayback } from "./transport/useSpacePlayback";
import { useTransportTime } from "./transport/useTransportTime";

/**
 * A quiet transport strip, not a timeline: play, scrub, timecode, loop, mute.
 * Trim and cuts live outside Studio's scope.
 */
function TransportBar({ video }: { video: HTMLVideoElement | null }) {
  const source = useStudioStore((s) => s.source);
  const isPlaying = useStudioStore((s) => s.isPlaying);
  const videoError = useStudioStore((s) => s.videoError);
  const [time, setTime] = useTransportTime(video, isPlaying);

  useSpacePlayback();

  if (!video || source?.kind !== "video") return null;

  const duration = source.duration;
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
        <PlayButton />
        <TransportScrubber time={time} duration={duration} onSeek={seek} />
        <LoopButton />
        <MuteButton />
      </div>
    </div>
  );
}

export default TransportBar;
