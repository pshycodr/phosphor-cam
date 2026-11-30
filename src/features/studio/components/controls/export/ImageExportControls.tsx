import { SliderField } from "@/shared/components/settings/common/EditorSlider";
import type { Codecs } from "@/shared/types";
import { Segmented } from "@/shared/ui/controls";

import { useStudioStore } from "../../../store/studioStore";

const MIN_SCALE = 1;
const MAX_SCALE = 20;
const WARN_SCALE = 12;
const CODECS = [
  { key: "png", label: "PNG" },
  { key: "jpeg", label: "JPEG" },
  { key: "webp", label: "WEBP" },
] as const satisfies readonly { key: Codecs; label: string }[];

const clampScale = (value: number) =>
  Math.min(MAX_SCALE, Math.max(MIN_SCALE, Math.round(value)));

/** Photo-only capture controls: format and scale. */
export function ImageExportControls() {
  const settings = useStudioStore((s) => s.settings);
  const updateSettings = useStudioStore((s) => s.updateSettings);
  const commitHistory = useStudioStore((s) => s.commitHistory);

  const scale = clampScale(settings.captureScale || 4);
  const codec = settings.captureCodec || "png";

  return (
    <div className="space-y-3 rounded-xl border border-line/80 bg-ink-3/40 px-3.5 py-3">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[11px] text-paper">Capture</p>
        <span className="font-mono text-[11px] text-faint tabular-nums">
          {Math.round(scale)}x
        </span>
      </div>

      <Segmented
        label="Image format"
        options={CODECS}
        value={codec}
        onChange={(next) => updateSettings({ captureCodec: next })}
      />

      <SliderField
        label="Scale"
        display={`${scale}x`}
        min={MIN_SCALE}
        max={MAX_SCALE}
        step={1}
        value={scale}
        accent={scale > WARN_SCALE ? "#ff6b5a" : "#38f370"}
        marks={[WARN_SCALE]}
        onChange={(value) =>
          updateSettings({ captureScale: clampScale(value) }, false)
        }
        onCommit={() => commitHistory()}
      />

      {scale > WARN_SCALE && (
        <p className="text-[10px] leading-relaxed text-alert">
          Above {WARN_SCALE}x takes longer and may fail on large canvases.
        </p>
      )}
    </div>
  );
}
