import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";

import { isVideoFile } from "../../media/videoSource";

function pasteExtension(type: string) {
  if (type === "image/jpeg") return "jpg";
  if (type === "video/quicktime") return "mov";
  const subtype = type.split("/")[1]?.split(";")[0];
  return subtype || "bin";
}

/** Drag-and-drop and clipboard entry for images and videos. */
export function useMediaDrop(onFileSelected: (file: File) => void) {
  const [isDragging, setIsDragging] = useState(false);
  const dragDepth = useRef(0);

  const acceptFile = (file: File | undefined | null) => {
    if (!file) return;
    if (file.type.startsWith("image/") || isVideoFile(file)) {
      onFileSelected(file);
      return;
    }
    toast.error("Please choose an image or video file.");
  };

  const dropHandlers = {
    onDragEnter: (e: React.DragEvent) => {
      e.preventDefault();
      dragDepth.current += 1;
      setIsDragging(true);
    },
    onDragLeave: (e: React.DragEvent) => {
      e.preventDefault();
      dragDepth.current -= 1;
      if (dragDepth.current <= 0) setIsDragging(false);
    },
    onDragOver: (e: React.DragEvent) => e.preventDefault(),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      dragDepth.current = 0;
      setIsDragging(false);
      acceptFile(e.dataTransfer.files[0]);
    },
  };

  const pasteFromClipboard = async () => {
    try {
      for (const item of await navigator.clipboard.read()) {
        const type = item.types.find(
          (t) => t.startsWith("image/") || t.startsWith("video/")
        );
        if (type) {
          const blob = await item.getType(type);
          onFileSelected(
            new File([blob], `pasted-${Date.now()}.${pasteExtension(type)}`, {
              type,
            })
          );
          return;
        }
      }
      toast.error("No image or video found in clipboard");
    } catch {
      toast.error("Clipboard access was denied or not supported");
    }
  };

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const file = e.clipboardData?.files?.[0];
      if (!file) return;
      if (file.type.startsWith("image/") || isVideoFile(file)) {
        onFileSelected(file);
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [onFileSelected]);

  return { isDragging, dropHandlers, pasteFromClipboard };
}
