import type {
  AnyCanvas,
  AsciiSettings,
  Ctx2D,
  RenderOptions,
} from "@/shared/types";
import type { EffectKey } from "@/shared/types/effects";

import { applyChromaticAberration } from "./chromaticAberration";
import { applyBloom, applyGlow, applyHalation } from "./glow";
import { applyGrain } from "./grain";
import { applyScanlines } from "./scanlines";
import { applyVignette } from "./vignette";

export interface EffectPipelineEntry {
  key: EffectKey;
  apply: (
    canvas: AnyCanvas,
    ctx: Ctx2D,
    intensity: number,
    scale: number
  ) => void;
}

export const EFFECT_PIPELINE: EffectPipelineEntry[] = [
  { key: "chromaticAberration", apply: applyChromaticAberration },
  { key: "glow", apply: applyGlow },
  { key: "bloom", apply: applyBloom },
  { key: "halation", apply: applyHalation },
  { key: "vignette", apply: applyVignette },
  { key: "scanlines", apply: applyScanlines },
  { key: "grain", apply: applyGrain },
];

export function runEffectPipeline(
  canvas: AnyCanvas,
  ctx: Ctx2D,
  settings: AsciiSettings,
  options?: RenderOptions
): void {
  const scale = options?.effectScale ?? 1;

  for (const { key, apply } of EFFECT_PIPELINE) {
    const effect = settings.effects[key];
    if (!effect.enabled) continue;

    if (key === "grain") {
      // Video gets a deterministic tile so grain does not boil between frames.
      // Photos keep the original cycling behaviour.
      applyGrain(
        canvas,
        ctx,
        effect.intensity,
        options?.temporalStable ? (options.frameIndex ?? 0) : undefined,
        scale
      );
      continue;
    }

    apply(canvas, ctx, effect.intensity, scale);
  }
}
