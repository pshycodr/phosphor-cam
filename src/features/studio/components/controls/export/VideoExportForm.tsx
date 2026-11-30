import { useMemo, useState } from "react";

import { Film, Loader2 } from "lucide-react";

import { Button } from "@/shared/ui/buttons";
import { Field, Segmented } from "@/shared/ui/controls";

import {
  estimateVideoSize,
  getVideoOutputBox,
  type VideoContainer,
  type VideoFps,
  type VideoExportCapabilities,
} from "../../../export/videoExport";
import type { LoadedVideoSource } from "../../../media/types";
import type { VideoExportRequest } from "./useVideoExport";
import {
  AUDIO,
  CONTAINERS,
  formatBytes,
  RATES,
  SIZES,
  type RateKey,
  type SizeKey,
} from "./videoOptions";

/** Format, resolution, frame rate and audio for a video export. */
export function VideoExportForm({
  source,
  capabilities,
  disabled,
  onExport,
}: {
  source: LoadedVideoSource;
  capabilities: VideoExportCapabilities | null;
  disabled: boolean;
  onExport: (request: VideoExportRequest) => void;
}) {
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
    <div className="space-y-3.5 rounded-xl border border-line/80 bg-ink-3/40 px-3.5 py-3.5">
      <Field label="Format">
        <Segmented
          label="Format"
          options={containers}
          value={container}
          onChange={(next) => setPickedContainer(next as VideoContainer)}
        />
      </Field>

      <Field label="Resolution" value={`${box.width} × ${box.height} px`}>
        <Segmented
          label="Resolution"
          options={SIZES}
          value={size}
          onChange={(next) => setSize(next as SizeKey)}
        />
      </Field>

      <Field label="Frame rate">
        <Segmented
          label="Frame rate"
          options={RATES}
          value={rate}
          onChange={(next) => setRate(next as RateKey)}
        />
      </Field>

      {source.hasAudio !== false && (
        <Field label="Audio" value={keepAudio ? "Included" : "Muted"}>
          <Segmented
            label="Audio"
            options={AUDIO}
            value={keepAudio ? "keep" : "mute"}
            onChange={(next) => setKeepAudioChoice(next === "keep")}
          />
        </Field>
      )}

      <div className="flex items-baseline justify-between gap-3 border-t border-line/60 pt-3">
        <span className="text-[11px] text-faint">Estimated size</span>
        <span className="font-mono text-[11px] text-paper tabular-nums">
          ~{formatBytes(estimate)}
        </span>
      </div>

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
