import { memo } from "react";

import { Clipboard, Upload } from "lucide-react";

import { Button } from "@/shared/ui/buttons";

import { SampleGrid } from "./emptyState/SampleGrid";
import { useMediaDrop } from "./emptyState/useMediaDrop";

interface StudioEmptyStateProps {
  onOpenFilePicker: () => void;
  onFileSelected: (file: File) => void;
  onSampleLoaded: () => void;
}

function StudioEmptyState({
  onOpenFilePicker,
  onFileSelected,
  onSampleLoaded,
}: StudioEmptyStateProps) {
  const { isDragging, dropHandlers, pasteFromClipboard } =
    useMediaDrop(onFileSelected);

  return (
    <div
      {...dropHandlers}
      className="flex h-full w-full items-center justify-center overflow-y-auto px-4 py-10 select-none"
    >
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <p className="font-mono text-[9px] tracking-[0.24em] text-faint uppercase">
            Phosphor Cam · Studio
          </p>
          <h2 className="mt-3 text-xl font-medium tracking-tight text-paper">
            Open an image or video
          </h2>
          <p className="mx-auto mt-2 max-w-xs text-[11px] leading-relaxed text-muted">
            ASCII, dither, halftone, lines, and voxel renders, tuned live.
          </p>
        </div>

        <div
          className={`rounded-2xl border border-dashed px-6 py-8 text-center transition-colors ${
            isDragging
              ? "border-signal/60 bg-signal/5"
              : "border-line-strong bg-ink-2/40"
          }`}
        >
          <span
            className={`mx-auto flex size-11 items-center justify-center rounded-full border ${
              isDragging
                ? "border-signal/50 bg-signal/10 text-signal"
                : "border-line/80 bg-ink-3/60 text-muted"
            }`}
          >
            <Upload size={18} aria-hidden="true" />
          </span>

          <p className="mt-3 text-xs text-paper">
            {isDragging ? "Release to load" : "Drop an image or video here"}
          </p>
          <p className="mt-0.5 font-mono text-[10px] text-faint tabular-nums">
            PNG · JPEG · WEBP · MP4 · WEBM
          </p>

          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Button variant="primary" size="sm" onClick={onOpenFilePicker}>
              <Upload size={14} aria-hidden="true" />
              Select file
            </Button>
            <Button variant="outline" size="sm" onClick={pasteFromClipboard}>
              <Clipboard size={14} aria-hidden="true" />
              Paste
            </Button>
          </div>
        </div>

        <SampleGrid onLoaded={onSampleLoaded} />
      </div>
    </div>
  );
}

export default memo(StudioEmptyState);
