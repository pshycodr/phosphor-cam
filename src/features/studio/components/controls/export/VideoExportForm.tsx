import { useMemo, useState } from "react";

import { Film, Loader2 } from "lucide-react";

import { Button } from "@/shared/ui/buttons";
import { Segmented } from "@/shared/ui/controls";

import {
  estimateVideoSize,
  getVideoOutputBox,
  type VideoContainer,
  type VideoFps,
  type VideoExportCapabilities,
} from "../../../export/videoExport";
import type { LoadedVideoSource } from "../../../media/types";
import type { VideoExportRequest } from "./useVideoExport";

const CONTAINERS = [
  { key: "mp4", label: "MP4" },
  { key: "webm", label: "WEBM" },
] as const;

const SIZES = [
  { key: "720", label: "720p" },
  { key: "1080", label: "1080p" },
  { key: "source", label: "Source" },
] as const;

const RATES = [
  { key: "source", label: "Source" },
  { key: "30", label: "30" },
  { key: "24", label: "24" },
] as const;

const AUDIO = [
  { key: "keep", label: "Keep" },
  { key: "mute", label: "Mute" },
] as const;

type SizeKey = (typeof SIZES)[number]["key"];
type RateKey = (typeof RATES)[number]["key"];

function formatBytes(bytes: number) {
  if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(1)} GB`;
  if (bytes >= 1e6) return `${Math.round(bytes / 1e6)} MB`;
  return `${Math.max(1, Math.round(bytes / 1e3))} KB`;
}

interface VideoExportFormProps {
  source: LoadedVideoSource;
  capabilities: VideoExportCapabilities | null;
  disabled: boolean;
  onExport: (request: VideoExportRequest) => void;
}

/** Container, size, frame rate and audio for a video export. */
export function VideoExportForm({
  source,
  capabilities,
  disabled,
  onExport,
}: VideoExportFormProps) {
  const containers = useMemo(
    () =>
      CONTAINERS.filter((option) =>
        option.key === "mp4" ? capabilities?.mp4 : capabilities?.webm
      ),
    [capabilities]
  );

  const [pickedContainer, setPickedContainer] = useState<VideoContainer>("mp4");
  const [size, setSize] = useState<SizeKey>("1080");
  const [rate, setRate] = useState<RateKey>("source");
  const [keepAudioChoice, setKeepAudioChoice] = useState(true);

  const container = containers.some((option) => option.key === pickedContainer)
    ? pickedContainer
    : (containers[0]?.key ?? "mp4");
  const keepAudio = source.hasAudio !== false && keepAudioChoice;

  const maxEdge =
    size === "source"
      ? Math.max(source.nativeWidth, source.nativeHeight)
      : Number(size);
  const box = getVideoOutputBox(source, maxEdge);
  const fps: VideoFps = rate === "source" ? "source" : rate === "30" ? 30 : 24;
  const estimate = estimateVideoSize(source, maxEdge, fps);
  const tooLong = source.duration > 60;
  const tooLarge = estimate > 150 * 1e6;

  if (capabilities && containers.length === 0) {
    return (
      <p className="rounded-xl border border-alert/30 bg-alert/10 px-3.5 py-3 text-[11px] leading-relaxed text-alert">
        This browser can&apos;t encode video. You can still save the current
        frame as an image.
      </p>
    );
  }

  return (
    <div className="space-y-3 rounded-xl border border-line/80 bg-ink-3/40 px-3.5 py-3">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[11px] text-paper">Video</p>
        <span className="font-mono text-[11px] text-faint tabular-nums">
          {box.width} × {box.height}
        </span>
      </div>

      <Segmented
        label="Container"
        options={containers}
        value={container}
        onChange={(next) => setPickedContainer(next as VideoContainer)}
      />

      <Segmented
        label="Output size"
        options={SIZES}
        value={size}
        onChange={(next) => setSize(next as SizeKey)}
      />

      <Segmented
        label="Frame rate"
        options={RATES}
        value={rate}
        onChange={(next) => setRate(next as RateKey)}
      />

      {source.hasAudio !== false && (
        <Segmented
          label="Audio"
          options={AUDIO}
          value={keepAudio ? "keep" : "mute"}
          onChange={(next) => setKeepAudioChoice(next === "keep")}
        />
      )}

      <p className="font-mono text-[10px] text-faint tabular-nums">
        ~{formatBytes(estimate)} ·{" "}
        {rate === "source" ? "source rate" : `${rate} fps`}
      </p>

      {(tooLong || tooLarge) && (
        <p className="text-[10px] leading-relaxed text-alert">
          {tooLong ? "Clips over a minute take a while. " : ""}
          {tooLarge
            ? "This export is large; try 720p or a lower frame rate."
            : ""}
        </p>
      )}

      <Button
        variant="primary"
        className="w-full"
        disabled={disabled || !capabilities}
        onClick={() => onExport({ container, maxEdge, fps, keepAudio })}
      >
        {!capabilities ? (
          <Loader2
            size={15}
            aria-hidden="true"
            className="animate-spin motion-reduce:animate-none"
          />
        ) : (
          <Film size={15} aria-hidden="true" />
        )}
        {capabilities ? "Export video" : "Checking browser"}
      </Button>
    </div>
  );
}
