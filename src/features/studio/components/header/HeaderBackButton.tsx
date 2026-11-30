import { ChevronLeft } from "lucide-react";

interface HeaderBackButtonProps {
  editing: boolean;
  onBack: () => void;
}

export function HeaderBackButton({ editing, onBack }: HeaderBackButtonProps) {
  return (
    <button
      type="button"
      onClick={onBack}
      title={editing ? "Back to Studio" : "Return to camera"}
      aria-label={editing ? "Back to Studio" : "Return to camera"}
      className="press flex h-11 min-w-11 items-center justify-center gap-1 rounded-full pr-2 pl-1.5 text-[10px] font-medium tracking-[0.12em] text-muted uppercase hover:bg-ink-3 hover:text-paper"
    >
      <ChevronLeft size={15} aria-hidden="true" />
      <span className={editing ? "hidden sm:inline" : ""}>
        {editing ? "Studio" : "Camera"}
      </span>
    </button>
  );
}
