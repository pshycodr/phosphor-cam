import type { AsciiSettings, RendererInstance, Size } from "@/shared/types";

import { ExportRenderer, type PreviewGrid } from "./exportRender";
import type { StudioFrame } from "./protocol";

export interface WorkerState {
  canvas: OffscreenCanvas | null;
  ctx: OffscreenCanvasRenderingContext2D | null;
  getRenderer: ((mode: AsciiSettings["renderMode"]) => RendererInstance) | null;
  settings: AsciiSettings | null;
  sourceFrame: StudioFrame | null;
  sourceSize: Size;
  isVideo: boolean;
  lastFrameIndex: number;
  targetSize: Size;
  previewGrid: PreviewGrid | null;
  exportRenderer: ExportRenderer;
}

export function createWorkerState(): WorkerState {
  return {
    canvas: null,
    ctx: null,
    getRenderer: null,
    settings: null,
    sourceFrame: null,
    sourceSize: { width: 0, height: 0 },
    isVideo: false,
    lastFrameIndex: 0,
    targetSize: { width: 0, height: 0 },
    previewGrid: null,
    exportRenderer: new ExportRenderer(),
  };
}
