import { Loader2, X } from "lucide-react";

import { Button } from "@/shared/ui/buttons";

import { useStudioStore } from "../../../store/studioStore";

const STAGE_LABEL = {
  rendering: "Rendering frames",
  encoding: "Encoding",
  saving: "Saving",
} as const;

/** Live progress for a running video export, with a real cancel. */
export function ExportProgress() {
  const progress = useStudioStore((s) => s.exportProgress);
  const stage = useStudioStore((s) => s.exportStage);
  const cancel = useStudioStore((s) => s.exportCancel);
  const percent = Math.round(progress * 100);

  return (
    <div className="space-y-3 rounded-xl border border-line/80 bg-ink-3/40 px-3.5 py-3">
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-[11px] text-paper">
          <Loader2
            size={13}
            aria-hidden="true"
            className="animate-spin text-signal motion-reduce:animate-none"
          />
          {STAGE_LABEL[stage ?? "rendering"]}
        </span>
        <span className="font-mono text-[11px] text-paper tabular-nums">
          {percent}%
        </span>
      </div>

      <div
        role="progressbar"
        aria-label="Video export progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="h-0.5 w-full overflow-hidden rounded-full bg-line"
      >
        <div
          className="h-full rounded-full bg-signal transition-[width] duration-200 ease-[var(--ease-out)]"
          style={{ width: `${percent}%` }}
        />
      </div>

      <Button
        variant="outline"
        size="sm"
        className="w-full"
        onClick={() => cancel?.()}
      >
        <X size={13} aria-hidden="true" />
        Cancel export
      </Button>
    </div>
  );
}
