import { useEffect, useState } from "react";

import {
  getVideoExportCapabilities,
  type VideoExportCapabilities,
} from "../../../export/videoExport";

/** Probe MediaRecorder and WebCodecs once per modal open. */
export function useVideoExportCapabilities(open: boolean) {
  const [capabilities, setCapabilities] =
    useState<VideoExportCapabilities | null>(null);

  useEffect(() => {
    if (!open) return;

    let active = true;

    void getVideoExportCapabilities().then((next) => {
      if (active) setCapabilities(next);
    });

    return () => {
      active = false;
    };
  }, [open]);

  return capabilities;
}
