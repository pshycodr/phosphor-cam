import type { Size } from "@/shared/types";

/** Fit the source inside a target box without cropping, then snap to cells. */
export function getCellGrid(
  size: Size,
  target: Size,
  cellSize: number
): { srcW: number; srcH: number } {
  const sourceAspect = size.width / size.height;
  const boxAspect = target.width / target.height;

  let fittedW: number;
  let fittedH: number;

  if (boxAspect > sourceAspect) {
    fittedH = target.height;
    fittedW = target.height * sourceAspect;
  } else {
    fittedW = target.width;
    fittedH = target.width / sourceAspect;
  }

  return {
    srcW: Math.max(1, Math.floor(fittedW / cellSize)),
    srcH: Math.max(1, Math.floor(fittedH / cellSize)),
  };
}
