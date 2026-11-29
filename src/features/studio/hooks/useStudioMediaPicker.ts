import { useCallback, useRef } from "react";
import toast from "react-hot-toast";

import { compressStudioVideo } from "../media/videoCompress";
import {
  formatTimecode,
  isVideoFile,
  loadStudioVideo,
  validateVideoFile,
} from "../media/videoSource";
import { useStudioStore } from "../store/studioStore";
import { loadBoundedStudioImage } from "../utils/imageSource";

/**
 * Loads a photo or video into Studio. `onLoaded` runs after the store has the
 * source, so the empty screen can push /studio/edit without a separate effect.
 */
export function useStudioMediaPicker(onLoaded?: () => void) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const loadImage = useStudioStore((s) => s.loadImage);
  const loadVideo = useStudioStore((s) => s.loadVideo);

  const openFilePicker = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const processFile = useCallback(
    async (file: File) => {
      if (isVideoFile(file)) {
        const validation = validateVideoFile(file);
        if (validation) {
          toast.error(validation);
          return;
        }

        try {
          const toastId = toast.loading("Optimizing video…");
          let optimized: Awaited<ReturnType<typeof compressStudioVideo>> = null;
          try {
            optimized = await compressStudioVideo(file, {
              onProgress: (progress) =>
                toast.loading(
                  `Optimizing video… ${Math.round(progress * 100)}%`,
                  { id: toastId }
                ),
            });
          } finally {
            toast.dismiss(toastId);
          }

          const video = await loadStudioVideo(optimized?.file ?? file);
          loadVideo(video);
          toast.success(
            `Loaded ${file.name} · ${formatTimecode(video.duration)}`
          );
          onLoaded?.();
        } catch (err) {
          console.error("Error loading video file", err);
          toast.error(
            err instanceof Error
              ? err.message
              : "Failed to load video. The file may be corrupted or unsupported."
          );
        }
        return;
      }

      if (!file.type.startsWith("image/")) {
        toast.error("Unsupported file type. Choose an image or a video.");
        return;
      }

      try {
        const source = await loadBoundedStudioImage(file);

        loadImage(file, source.url, file.name, source.width, source.height);
        toast.success(`Loaded ${file.name}`);
        onLoaded?.();
      } catch (err) {
        console.error("Error loading image file", err);
        toast.error("Failed to load image. The file may be corrupted.");
      }
    },
    [loadImage, loadVideo, onLoaded]
  );

  const handleFileInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) void processFile(file);
      e.target.value = "";
    },
    [processFile]
  );

  return { fileInputRef, openFilePicker, processFile, handleFileInputChange };
}
