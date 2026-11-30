import type { ReactNode } from "react";

import { Download, Eye, Redo2, RotateCcw, Undo2 } from "lucide-react";

import { IconButton } from "@/shared/ui/buttons";

import { useStudioStore } from "../../store/studioStore";

function Action({
  label,
  onClick,
  disabled,
  danger,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
  children: ReactNode;
}) {
  return (
    <IconButton
      label={label}
      size="md"
      variant="ghost"
      disabled={disabled}
      onClick={onClick}
      className={danger ? "hover:text-alert" : undefined}
    >
      {children}
    </IconButton>
  );
}

/** Undo, redo, reset, compare and export for the editor header. */
export function HeaderActions() {
  const undo = useStudioStore((s) => s.undo);
  const redo = useStudioStore((s) => s.redo);
  const resetSettings = useStudioStore((s) => s.resetSettings);
  const isComparing = useStudioStore((s) => s.isComparing);
  const setIsComparing = useStudioStore((s) => s.setIsComparing);
  const setIsExportModalOpen = useStudioStore((s) => s.setIsExportModalOpen);
  const canUndo = useStudioStore((s) => s.historyIndex > 0);
  const canRedo = useStudioStore((s) => s.historyIndex < s.history.length - 1);

  const stopCompare = () => setIsComparing(false);

  return (
    <div className="flex items-center gap-0.5 sm:gap-1">
      <Action label="Undo (Ctrl+Z)" onClick={undo} disabled={!canUndo}>
        <Undo2 size={15} aria-hidden="true" />
      </Action>
      <Action
        label="Redo (Ctrl+Shift+Z / Ctrl+Y)"
        onClick={redo}
        disabled={!canRedo}
      >
        <Redo2 size={15} aria-hidden="true" />
      </Action>
      <Action label="Reset all adjustments" onClick={resetSettings} danger>
        <RotateCcw size={15} aria-hidden="true" />
      </Action>

      <span aria-hidden="true" className="mx-1 h-4 w-px bg-line" />

      <button
        type="button"
        title="Hold to compare with the original"
        aria-pressed={isComparing}
        onMouseDown={() => setIsComparing(true)}
        onMouseUp={stopCompare}
        onMouseLeave={stopCompare}
        onTouchStart={() => setIsComparing(true)}
        onTouchEnd={stopCompare}
        onTouchCancel={stopCompare}
        className={`press flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border px-3 text-[10px] font-medium tracking-[0.12em] uppercase ${
          isComparing
            ? "border-signal/50 bg-signal/10 text-signal"
            : "border-transparent text-muted hover:bg-ink-3 hover:text-paper"
        }`}
      >
        <Eye size={14} aria-hidden="true" />
        <span className="hidden sm:inline">Compare</span>
      </button>

      <button
        type="button"
        aria-label="Export"
        onClick={() => setIsExportModalOpen(true)}
        className="press ml-0.5 flex h-11 items-center gap-2 rounded-full bg-paper px-3.5 text-[10px] font-semibold tracking-[0.12em] text-ink uppercase hover:bg-white"
      >
        <Download size={14} strokeWidth={2} aria-hidden="true" />
        <span className="hidden sm:inline">Export</span>
      </button>
    </div>
  );
}
