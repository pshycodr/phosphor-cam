import { Check, Download } from "lucide-react";

import { Button } from "@/shared/ui/buttons";

import type { VideoExportFile } from "./useVideoExport";
import { formatBytes } from "./videoOptions";

/**
 * Web exports end here: browsers only allow a download from a real click, and
 * a programmatic one after a long export is often blocked.
 */
export function VideoExportResult({
  file,
  onDone,
}: {
  file: VideoExportFile;
  onDone: () => void;
}) {
  return (
    <div className="space-y-3 rounded-xl border border-line/80 bg-ink-3/40 px-3.5 py-3">
      <div className="flex items-center gap-2 text-[11px] text-paper">
        <Check size={13} aria-hidden="true" className="text-signal" />
        Video ready
        <span className="ml-auto font-mono text-[10px] text-faint tabular-nums">
          {formatBytes(file.size)}
        </span>
      </div>

      <a
        href={file.url}
        download={file.fileName}
        className="press flex h-11 w-full items-center justify-center gap-2 rounded-full bg-paper text-[10px] font-semibold tracking-[0.12em] text-ink uppercase hover:bg-white"
      >
        <Download size={14} strokeWidth={2} aria-hidden="true" />
        Save video
      </a>

      <Button variant="outline" size="sm" className="w-full" onClick={onDone}>
        Done
      </Button>
    </div>
  );
}
