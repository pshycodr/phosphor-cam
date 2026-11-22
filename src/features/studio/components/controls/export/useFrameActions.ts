import { useCallback, useState } from "react";
import toast from "react-hot-toast";

import { RENDERERS } from "@/core/renderers/registry";
import type { AsciiSettings, Codecs } from "@/shared/types";
import { saveImage as saveImageToDevice } from "@/shared/utils/saveImage";

import type { StudioSource } from "../../../media/types";
import { useStudioStore } from "../../../store/studioStore";

async function imageElement(url: string) {
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.src = url;
  await img.decode();
  return img;
}

/**
 * Save / copy the current frame. Works for photos and for the frame the video
 * worker currently holds, so a video session can still export a still.
 */
export function useFrameActions(
  source: StudioSource,
  settings: AsciiSettings,
  onDone: () => void
) {
  const [copiedAscii, setCopiedAscii] = useState(false);
  const [copiedImage, setCopiedImage] = useState(false);
  const setIsExporting = useStudioStore((s) => s.setIsExporting);

  const captureBlob = useCallback(
    async (codec?: Codecs): Promise<Blob> => {
      const controller = useStudioStore.getState().workerController;
      if (controller?.isReady()) {
        return await controller.capture({
          width: source.width,
          height: source.height,
        });
      }

      if (source.kind !== "image") {
        throw new Error("The video frame is not ready yet");
      }

      const img = await imageElement(source.url);
      const renderer = RENDERERS[settings.renderMode](
        new OffscreenCanvas(1, 1)
      );
      if (!renderer.captureImage) {
        throw new Error(
          `Capture is not implemented for ${settings.renderMode}`
        );
      }

      return await renderer.captureImage(
        img,
        codec ? { ...settings, captureCodec: codec } : settings,
        { width: source.width, height: source.height }
      );
    },
    [settings, source]
  );

  const saveFrame = useCallback(async () => {
    setIsExporting(true);
    try {
      const blob = await captureBlob();
      const codec = settings.captureCodec || "png";
      const ext = codec === "jpeg" ? "jpg" : codec;
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
      });

      const base = source.name.replace(/\.[^/.]+$/, "");
      await saveImageToDevice(
        dataUrl,
        `${base}-phosphor-${settings.renderMode}-${Date.now()}.${ext}`
      );
      toast.success("Image exported and saved!");
      onDone();
    } catch (err) {
      console.error("Export error", err);
      toast.error(
        err instanceof Error ? err.message : "Failed to export image"
      );
    } finally {
      setIsExporting(false);
    }
  }, [captureBlob, onDone, settings, setIsExporting, source.name]);

  const copyFrame = useCallback(async () => {
    setIsExporting(true);
    try {
      const blob = await captureBlob("png");
      await navigator.clipboard.write([
        new ClipboardItem({ "image/png": blob }),
      ]);
      setCopiedImage(true);
      toast.success("Image copied to clipboard!");
      window.setTimeout(() => setCopiedImage(false), 2000);
    } catch (err) {
      console.error("Copy image error", err);
      toast.error("Could not copy image to clipboard");
    } finally {
      setIsExporting(false);
    }
  }, [captureBlob, setIsExporting]);

  const copyAscii = useCallback(async () => {
    try {
      const controller = useStudioStore.getState().workerController;
      if (controller?.isReady()) {
        await navigator.clipboard.writeText(await controller.getAsciiText());
      } else if (source.kind === "image") {
        const img = await imageElement(source.url);
        const renderer = RENDERERS.ascii(new OffscreenCanvas(1, 1));
        const text = renderer.getAsciiText?.(img, settings) ?? "";
        await navigator.clipboard.writeText(text);
      } else {
        throw new Error("The video frame is not ready yet");
      }

      setCopiedAscii(true);
      toast.success("Plaintext ASCII copied!");
      window.setTimeout(() => setCopiedAscii(false), 2000);
    } catch (err) {
      console.error("Copy ASCII text error", err);
      toast.error("Failed to copy ASCII text");
    }
  }, [settings, source]);

  return { copiedAscii, copiedImage, saveFrame, copyFrame, copyAscii };
}
