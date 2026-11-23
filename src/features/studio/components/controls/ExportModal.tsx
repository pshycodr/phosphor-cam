import { memo, useCallback, useRef } from "react";
import toast from "react-hot-toast";

import { Download, X } from "lucide-react";

import { useBackHandler } from "@/shared/hooks/useBackHandler";
import { usePresence } from "@/shared/hooks/usePresence";
import { IconButton } from "@/shared/ui/buttons";

import { useStudioStore } from "../../store/studioStore";
import { ExportProgress } from "./export/ExportProgress";
import { FrameActions } from "./export/FrameActions";
import { ImageExportControls } from "./export/ImageExportControls";
import { useModalFocus } from "./export/useModalFocus";
import { useVideoExport } from "./export/useVideoExport";
import { useVideoExportCapabilities } from "./export/useVideoExportCapabilities";
import { VideoExportForm } from "./export/VideoExportForm";
import { VideoExportResult } from "./export/VideoExportResult";

function ExportModal() {
  const isOpen = useStudioStore((s) => s.isExportModalOpen);
  const setIsOpen = useStudioStore((s) => s.setIsExportModalOpen);
  const source = useStudioStore((s) => s.source);
  const settings = useStudioStore((s) => s.settings);
  const isExporting = useStudioStore((s) => s.isExporting);
  const exportCancel = useStudioStore((s) => s.exportCancel);
  const mounted = usePresence(isOpen, 180);

  const panelRef = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setIsOpen(false), [setIsOpen]);
  const { run: runVideoExport, file, clear } = useVideoExport(close);

  const dismiss = useCallback(() => {
    clear();
    setIsOpen(false);
  }, [clear, setIsOpen]);

  const requestClose = useCallback(() => {
    const state = useStudioStore.getState();

    if (!state.isExporting) {
      clear();
      state.setIsExportModalOpen(false);
      return;
    }

    if (!state.exportCancel) {
      toast("Export in progress");
      return;
    }

    if (window.confirm("Cancel the video export?")) state.exportCancel();
  }, [clear]);

  useBackHandler(isOpen, requestClose);
  useModalFocus(isOpen, panelRef, requestClose);

  const isVideo = source?.kind === "video";
  const capabilities = useVideoExportCapabilities(isOpen && isVideo);
  const videoRunning = isExporting && exportCancel !== null;

  if (!mounted || !source) return null;

  return (
    <div
      data-state={isOpen ? "open" : "closed"}
      aria-hidden={!isOpen}
      className={`modal-shell fixed inset-0 z-50 flex items-center justify-center bg-ink/80 p-4 backdrop-blur-sm ${
        isOpen ? "" : "pointer-events-none"
      }`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) requestClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-busy={isExporting}
        aria-labelledby="export-title"
        aria-describedby="export-desc"
        className="modal-panel max-h-[calc(100dvh-2rem)] w-full max-w-[400px] overflow-y-auto rounded-2xl border border-line bg-ink-2 shadow-[0_30px_80px_rgba(0,0,0,0.65)]"
      >
        <header className="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-line/80 bg-ink-2 pr-4 pl-5">
          <div className="flex items-center gap-2.5">
            <Download
              size={15}
              strokeWidth={1.75}
              aria-hidden="true"
              className="text-signal"
            />
            <h2
              id="export-title"
              className="text-[11px] font-semibold tracking-[0.18em] text-paper uppercase"
            >
              Export
            </h2>
          </div>
          <IconButton
            label="Close export"
            size="md"
            disabled={isExporting}
            onClick={requestClose}
          >
            <X size={17} strokeWidth={1.75} aria-hidden="true" />
          </IconButton>
        </header>

        <div className="space-y-2.5 px-5 pt-4 pb-5">
          <p id="export-desc" className="sr-only">
            {isVideo
              ? "Choose a container, output size, frame rate and audio, then export the video or save the current frame."
              : "Choose a capture format and scale, then save the current render, copy it to the clipboard, or copy its ASCII text."}
          </p>

          {isVideo ? (
            videoRunning ? (
              <ExportProgress />
            ) : file ? (
              <VideoExportResult file={file} onDone={dismiss} />
            ) : (
              <VideoExportForm
                source={source}
                capabilities={capabilities}
                disabled={isExporting}
                onExport={(request) => void runVideoExport(request)}
              />
            )
          ) : (
            <ImageExportControls />
          )}

          {!videoRunning && !file && (
            <FrameActions
              source={source}
              settings={settings}
              disabled={isExporting}
              onDone={close}
              saveVariant={isVideo ? "outline" : "primary"}
            />
          )}
        </div>
      </div>
    </div>
  );
}

export default memo(ExportModal);
