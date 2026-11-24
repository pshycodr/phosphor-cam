import type { AsciiSettings } from "./ascii";

export type Size = { width: number; height: number };

/** Renderers can now run on the main thread OR inside the worker. */
export type AnyCanvas = HTMLCanvasElement | OffscreenCanvas;
export type Ctx2D =
  | CanvasRenderingContext2D
  | OffscreenCanvasRenderingContext2D;

/**
 * Options for a single render pass. Photo rendering leaves these unset so its
 * output stays byte-identical; video rendering turns them on so noise does not
 * shimmer between frames.
 */
export interface RenderOptions {
  /** Use spatially stable dithering and a frame-indexed grain tile. */
  temporalStable?: boolean;
  /** Monotonic frame index, used to seed deterministic grain. */
  frameIndex?: number;
  /** Effect size relative to the preview. */
  effectScale?: number;
}

export interface RendererInstance {
  /** Draw one frame's worth of low-res pixel data onto the canvas. */
  render: (
    imageData: ImageData,
    ctx: Ctx2D,
    settings: AsciiSettings,
    cellSize: number,
    options?: RenderOptions
  ) => void;

  /**
   * Optional: produce a high-resolution still (data URL) directly from a
   * raw (non-downsampled) frame. Not every renderer needs to support this.
   */
  captureImage?: (
    frame: CanvasImageSource,
    settings: AsciiSettings,
    outputSize: { width: number; height: number }
  ) => Promise<Blob>;

  /** Optional: plain-text export. Only meaningful for the ascii renderer. */
  getAsciiText?: (frame: CanvasImageSource, settings: AsciiSettings) => string;
}

export type RendererFactory = (canvas: AnyCanvas) => RendererInstance;
