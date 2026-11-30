import { type RendererFactory } from "@/shared/types";

import { captureDither } from "./captureDither";
import { createDitherRender } from "./renderDither";

/**
 * Dither renderer. Photos use Floyd-Steinberg; video passes a temporal-stable
 * option so the same frame gets ordered dithering and does not shimmer.
 */
export const createDitherRenderer: RendererFactory = (canvas) => {
  const render = createDitherRender();

  return {
    render: (imageData, ctx, settings, cellSize, options) =>
      render(canvas, imageData, ctx, settings, cellSize, options),
    captureImage: captureDither,
  };
};
