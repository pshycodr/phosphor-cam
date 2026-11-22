import type { AsciiSettings, RendererInstance, Size } from "@/shared/types";

import type { FromStudioWorker, StudioFrame, ToStudioWorker } from "./protocol";

export async function captureFrame(
  frame: StudioFrame,
  settings: AsciiSettings,
  renderer: RendererInstance,
  outputSize: Size
) {
  if (!renderer.captureImage) {
    throw new Error(`Capture not supported for ${settings.renderMode}`);
  }
  return renderer.captureImage(frame, settings, outputSize);
}

export function frameAscii(
  frame: StudioFrame,
  settings: AsciiSettings,
  renderer: RendererInstance
) {
  return renderer.getAsciiText?.(frame, settings) ?? "";
}

type FrameOutputMessage = Extract<
  ToStudioWorker,
  { type: "getAscii" | "capture" }
>;

interface FrameOutputState {
  settings: AsciiSettings | null;
  frame: StudioFrame | null;
  getRenderer: ((mode: AsciiSettings["renderMode"]) => RendererInstance) | null;
}

/** Handle still-frame capture and plaintext extraction for the current frame. */
export async function handleFrameOutput(
  msg: FrameOutputMessage,
  state: FrameOutputState
): Promise<FromStudioWorker> {
  try {
    if (!state.settings || !state.frame || !state.getRenderer) {
      throw new Error("No image or settings available");
    }

    const renderer = state.getRenderer(state.settings.renderMode);
    if (msg.type === "getAscii") {
      return {
        type: "ascii",
        id: msg.id,
        text: frameAscii(state.frame, state.settings, renderer),
      };
    }

    const blob = await captureFrame(
      state.frame,
      state.settings,
      renderer,
      msg.outputSize
    );
    return { type: "captured", id: msg.id, blob };
  } catch (err) {
    return {
      type: "error",
      id: msg.id,
      message: err instanceof Error ? err.message : String(err),
    };
  }
}
