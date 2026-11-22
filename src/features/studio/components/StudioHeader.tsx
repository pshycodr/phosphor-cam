import { memo } from "react";
import { useNavigate } from "react-router";

import { useStudioStore } from "../store/studioStore";
import { HeaderActions } from "./header/HeaderActions";
import { HeaderBackButton } from "./header/HeaderBackButton";
import { HeaderSourceInfo } from "./header/HeaderSourceInfo";
import { useUndoShortcuts } from "./header/useUndoShortcuts";

interface StudioHeaderProps {
  editing?: boolean;
  onBack?: () => void;
  onOpenFilePicker?: () => void;
}

function StudioHeader({
  editing = false,
  onBack,
  onOpenFilePicker,
}: StudioHeaderProps) {
  const navigate = useNavigate();
  const source = useStudioStore((s) => s.source);
  const undo = useStudioStore((s) => s.undo);
  const redo = useStudioStore((s) => s.redo);

  useUndoShortcuts(editing, undo, redo);

  const handleBack = () => {
    if (editing) {
      onBack?.();
      return;
    }

    if ((window.history.state?.idx ?? 0) > 0) {
      navigate(-1);
      return;
    }
    navigate("/", { replace: true });
  };

  return (
    <header className="relative z-30 flex shrink-0 flex-col border-b border-line/80 bg-ink/90 pt-[env(safe-area-inset-top)] backdrop-blur-xl select-none">
      <div className="relative flex h-14 items-center justify-between gap-2 pr-[max(0.75rem,env(safe-area-inset-right))] pl-[max(0.75rem,env(safe-area-inset-left))] md:pr-[max(1.25rem,env(safe-area-inset-right))] md:pl-[max(1.25rem,env(safe-area-inset-left))]">
        <div className="flex min-w-0 items-center gap-2.5">
          <HeaderBackButton editing={editing} onBack={handleBack} />

          <span aria-hidden="true" className="h-4 w-px bg-line" />

          <img
            src="/assets/logo.png"
            alt=""
            className="size-5 object-contain"
          />
          <span
            className={`${
              editing ? "hidden min-[430px]:inline" : ""
            } text-[11px] font-semibold tracking-[0.18em] text-paper uppercase`}
          >
            Studio
          </span>
        </div>

        {editing && source && (
          <HeaderSourceInfo
            source={source}
            onOpenFilePicker={onOpenFilePicker}
          />
        )}

        {editing && source && <HeaderActions />}
      </div>
    </header>
  );
}

export default memo(StudioHeader);
