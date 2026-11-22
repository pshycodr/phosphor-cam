import { useRef, useState } from "react";

import { useStudioStore } from "../../store/studioStore";

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 4;
const SWIPE_DISTANCE = 56;

const clampZoom = (zoom: number) =>
  Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));

const touchDistance = (touches: React.TouchList) =>
  Math.hypot(
    touches[0].clientX - touches[1].clientX,
    touches[0].clientY - touches[1].clientY
  );

interface PanStart {
  x: number;
  y: number;
  panX: number;
  panY: number;
}

/** Mouse, wheel, pinch, pan and horizontal-swipe handling for the viewport. */
export function useViewportGestures(onStep: (direction: 1 | -1) => void) {
  const zoom = useStudioStore((s) => s.zoom);
  const pan = useStudioStore((s) => s.pan);
  const setZoom = useStudioStore((s) => s.setZoom);
  const setPan = useStudioStore((s) => s.setPan);
  const resetZoomAndPan = useStudioStore((s) => s.resetZoomAndPan);

  const [isPanning, setIsPanning] = useState(false);
  const panStart = useRef<PanStart | null>(null);
  const pinchStart = useRef<{ dist: number; zoom: number } | null>(null);
  const swipeStart = useRef<{ x: number; y: number; time: number } | null>(
    null
  );

  const beginPan = (x: number, y: number) => {
    if (zoom <= 1) return;
    setIsPanning(true);
    panStart.current = { x, y, panX: pan.x, panY: pan.y };
  };

  const movePan = (x: number, y: number) => {
    const start = panStart.current;
    if (!start) return;
    setPan({ x: start.panX + x - start.x, y: start.panY + y - start.y });
  };

  const endPan = () => {
    setIsPanning(false);
    panStart.current = null;
  };

  const onTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      pinchStart.current = { dist: touchDistance(e.touches), zoom };
      swipeStart.current = null;
    } else if (e.touches.length === 1) {
      swipeStart.current = {
        x: e.touches[0].clientX,
        y: e.touches[0].clientY,
        time: e.timeStamp,
      };
      beginPan(e.touches[0].clientX, e.touches[0].clientY);
    }
  };

  const onTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2 && pinchStart.current) {
      const { dist, zoom: startZoom } = pinchStart.current;
      setZoom(clampZoom(startZoom * (touchDistance(e.touches) / dist)));
    } else if (e.touches.length === 1) {
      movePan(e.touches[0].clientX, e.touches[0].clientY);
    }
  };

  const onTouchEnd = (e: React.TouchEvent) => {
    const start = swipeStart.current;
    const touch = e.changedTouches[0];
    swipeStart.current = null;
    pinchStart.current = null;
    endPan();

    if (!start || !touch || zoom > 1) return;

    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;

    if (Math.abs(dx) >= SWIPE_DISTANCE && Math.abs(dx) > Math.abs(dy) * 1.2) {
      onStep(dx < 0 ? 1 : -1);
    }
  };

  return {
    zoom,
    pan,
    isPanning,
    cursor: zoom > 1 ? (isPanning ? "cursor-grabbing" : "cursor-grab") : "",
    handlers: {
      onWheel: (e: React.WheelEvent) =>
        setZoom((z) => clampZoom(z - e.deltaY * 0.0015)),
      onMouseDown: (e: React.MouseEvent) => beginPan(e.clientX, e.clientY),
      onMouseMove: (e: React.MouseEvent) => movePan(e.clientX, e.clientY),
      onMouseUp: endPan,
      onMouseLeave: endPan,
      onTouchStart,
      onTouchMove,
      onTouchEnd,
      onDoubleClick: () => (zoom > 1 ? resetZoomAndPan() : setZoom(2)),
    },
  };
}
