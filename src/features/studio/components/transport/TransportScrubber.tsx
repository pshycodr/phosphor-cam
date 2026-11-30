import { Range } from "@/shared/ui/controls";

import { formatTimecode } from "../../media/videoSource";

interface TransportScrubberProps {
  time: number;
  duration: number;
  onSeek: (time: number) => void;
}

/** Tabular timecode plus a single scrubber; not a timeline. */
export function TransportScrubber({
  time,
  duration,
  onSeek,
}: TransportScrubberProps) {
  return (
    <>
      <span className="w-[54px] shrink-0 text-right font-mono text-[10px] text-paper tabular-nums sm:w-auto sm:text-left">
        {formatTimecode(time)}
      </span>

      <Range
        min={0}
        max={Math.max(duration, 0.001)}
        step={0.05}
        value={Math.min(time, duration)}
        onChange={(e) => onSeek(Number(e.target.value))}
        aria-label="Video position"
        aria-valuetext={`${formatTimecode(time)} of ${formatTimecode(duration)}`}
        className="min-w-0 flex-1"
      />

      <span className="hidden w-[54px] shrink-0 font-mono text-[10px] text-faint tabular-nums sm:block">
        {formatTimecode(duration)}
      </span>
    </>
  );
}
