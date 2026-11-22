import { useCallback, useEffect, useRef, useState } from "react";

import { useStudioStore } from "../../store/studioStore";
import { StudioWorkerController } from "../../worker/StudioWorkerController";

/**
 * Creates the worker-backed canvas controller, keeps it sized to the viewport,
 * and feeds it the current settings and image source.
 */
export function useStudioController() {
  const containerRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<StudioWorkerController | null>(null);
  const [controller, setController] = useState<StudioWorkerController | null>(
    null
  );

  const source = useStudioStore((s) => s.source);
  const settings = useStudioStore((s) => s.settings);
  const setWorkerController = useStudioStore((s) => s.setWorkerController);

  const mountCanvas = useCallback(
    (mount: HTMLDivElement | null) => {
      if (!mount) return;

      const canvas = document.createElement("canvas");
      canvas.className = "block max-h-full max-w-full";
      canvas.style.maxWidth = "100%";
      canvas.style.maxHeight = "100%";
      mount.appendChild(canvas);

      try {
        const next = new StudioWorkerController(canvas);
        controllerRef.current = next;
        setController(next);
        setWorkerController(next);
        next.setSettings(useStudioStore.getState().settings);
      } catch (err) {
        console.error("Failed to initialize StudioWorkerController:", err);
      }

      return () => {
        setWorkerController(null);
        setController(null);
        controllerRef.current?.destroy();
        controllerRef.current = null;
        canvas.remove();
      };
    },
    [setWorkerController]
  );

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      controllerRef.current?.resize(width, height);
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    controllerRef.current?.setSettings(settings);
  }, [settings]);

  useEffect(() => {
    if (!source?.url || source.kind !== "image") return;

    let active = true;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = source.url;
    img.onload = async () => {
      if (!active) return;
      try {
        const bitmap = await createImageBitmap(img);
        if (active) controllerRef.current?.setImage(bitmap);
        else bitmap.close();
      } catch (err) {
        console.error("createImageBitmap failed:", err);
      }
    };

    return () => {
      active = false;
    };
  }, [source?.url, source?.kind]);

  return { containerRef, mountCanvas, controller };
}
