import { RENDERERS } from "@/core/renderers/registry";
import type { RendererInstance, RenderMode } from "@/shared/types";

/** One renderer instance per mode for a single canvas. */
export function createRendererCache(canvas: OffscreenCanvas) {
  const instances = new Map<RenderMode, RendererInstance>();

  return (mode: RenderMode): RendererInstance => {
    let instance = instances.get(mode);
    if (!instance) {
      instance = RENDERERS[mode](canvas);
      instances.set(mode, instance);
    }
    return instance;
  };
}
