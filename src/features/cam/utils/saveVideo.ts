import { Directory, Filesystem } from "@capacitor/filesystem";

import { getSavePath } from "@/shared/constants/config";
import { downloadBlob } from "@/shared/utils/downloadBlob";
import { isNative } from "@/shared/utils/isNative";

/** Big enough to keep the bridge calls few, small enough to stay in memory. */
const CHUNK_BYTES = 4 * 1024 * 1024;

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

/**
 * Write in slices: a single base64 string for a long video can exhaust the
 * WebView bridge, and a failed write leaves a 0-byte file behind.
 */
async function writeNative(blob: Blob, path: string) {
  for (let offset = 0; offset < blob.size; offset += CHUNK_BYTES) {
    const slice = blob.slice(offset, offset + CHUNK_BYTES);
    const data = await blobToBase64(slice);

    if (!data) throw new Error(EMPTY_EXPORT);

    const options = {
      path,
      data,
      directory: Directory.Documents,
    } as const;

    if (offset === 0) {
      await Filesystem.writeFile({ ...options, recursive: true });
    } else {
      await Filesystem.appendFile(options);
    }
  }

  const info = await Filesystem.stat({
    path,
    directory: Directory.Documents,
  });

  if (info.size !== blob.size) {
    throw new Error(
      "The video could not be fully written to storage. Check free space and try again."
    );
  }
}

export async function saveVideo(blob: Blob, fileName: string) {
  if (blob.size === 0) throw new Error(EMPTY_EXPORT);

  if (isNative()) {
    await writeNative(blob, getSavePath(fileName, "video"));
    return;
  }

  downloadBlob(blob, fileName);
}
