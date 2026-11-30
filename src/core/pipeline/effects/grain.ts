import type { AnyCanvas, Ctx2D } from "@/shared/types";

const GRAIN_TILE_COUNT = 4;
const GRAIN_TILE_SIZE = 128;

let grainTiles: OffscreenCanvas[] | null = null;
let grainFrame = 0;

function buildGrainTiles(): OffscreenCanvas[] {
  const tiles: OffscreenCanvas[] = [];
  for (let t = 0; t < GRAIN_TILE_COUNT; t++) {
    const tile = new OffscreenCanvas(GRAIN_TILE_SIZE, GRAIN_TILE_SIZE);
    const tctx = tile.getContext("2d");
    if (tctx) {
      const img = tctx.createImageData(GRAIN_TILE_SIZE, GRAIN_TILE_SIZE);
      for (let i = 0; i < img.data.length; i += 4) {
        const v = Math.random() * 255;
        img.data[i] = v;
        img.data[i + 1] = v;
        img.data[i + 2] = v;
        img.data[i + 3] = 255;
      }
      tctx.putImageData(img, 0, 0);
    }
    tiles.push(tile);
  }
  return tiles;
}

export function applyGrain(
  canvas: AnyCanvas,
  ctx: Ctx2D,
  intensity = 0.4,
  seed?: number,
  scale = 1
) {
  if (!grainTiles) grainTiles = buildGrainTiles();
  grainFrame++;

  // Photos keep the original cycling tiles. Video passes a frame index so the
  // same timestamp always picks the same tile in preview and export.
  const tile =
    grainTiles[
      seed === undefined
        ? grainFrame % grainTiles.length
        : Math.abs(seed) % grainTiles.length
    ];
  const pattern = ctx.createPattern(tile, "repeat");
  if (!pattern) return;

  ctx.save();
  ctx.globalCompositeOperation = "overlay";
  ctx.globalAlpha = 0.5 * intensity;
  if (scale !== 1) ctx.scale(scale, scale);
  ctx.fillStyle = pattern;
  ctx.fillRect(
    0,
    0,
    Math.ceil(canvas.width / scale),
    Math.ceil(canvas.height / scale)
  );
  ctx.restore();
}
