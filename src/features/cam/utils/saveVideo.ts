import { Directory, Filesystem } from "@capacitor/filesystem";

import { getSavePath } from "@/shared/constants/config";
import { downloadBlob } from "@/shared/utils/downloadBlob";
import { isNative } from "@/shared/utils/isNative";

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onloadend = () => {
      const result = reader.result;

      if (typeof result !== "string") {
        reject(new Error("Failed to convert blob to base64"));
        return;
      }

      resolve(result.split(",")[1] ?? "");
    };

    reader.onerror = () =>
      reject(new Error("The video data could not be read."));
    reader.readAsDataURL(blob);
  });
}

const EMPTY_EXPORT =
  "The export produced an empty file. Try a smaller output size or another format.";

export async function saveVideo(blob: Blob, fileName: string) {
  if (blob.size === 0) throw new Error(EMPTY_EXPORT);

  if (isNative()) {
    const base64 = await blobToBase64(blob);

    if (!base64) throw new Error(EMPTY_EXPORT);

    const path = getSavePath(fileName, "video");

    await Filesystem.writeFile({
      path,
      data: base64,
      directory: Directory.Documents,
      recursive: true,
    });

    const info = await Filesystem.stat({
      path,
      directory: Directory.Documents,
    });

    if (!info.size) {
      throw new Error(
        "The video could not be written to storage. Check free space and try again."
      );
    }

    return;
  }

  downloadBlob(blob, fileName);
}
