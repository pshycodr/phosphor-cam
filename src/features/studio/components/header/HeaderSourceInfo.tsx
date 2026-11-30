import type { StudioSource } from "../../media/types";

interface HeaderSourceInfoProps {
  source: StudioSource;
  onOpenFilePicker?: () => void;
}

/** Name, working size and kind, centred on wide screens only. */
export function HeaderSourceInfo({
  source,
  onOpenFilePicker,
}: HeaderSourceInfoProps) {
  return (
    <div className="pointer-events-none absolute left-1/2 hidden -translate-x-1/2 items-center gap-2 font-mono text-[10px] text-faint tabular-nums lg:flex">
      <span className="max-w-[180px] truncate text-muted" title={source.name}>
        {source.name}
      </span>
      <span aria-hidden="true" className="h-3 w-px bg-line" />
      <span>
        {source.width}×{source.height}
      </span>
      {source.kind === "video" && (
        <>
          <span aria-hidden="true" className="h-3 w-px bg-line" />
          <span className="text-signal">VIDEO</span>
        </>
      )}
      <button
        type="button"
        onClick={() => onOpenFilePicker?.()}
        className="pointer-events-auto text-paper underline decoration-line-strong underline-offset-4 hover:decoration-signal"
      >
        Change
      </button>
    </div>
  );
}
