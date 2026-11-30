import { BufferTarget, StreamTarget, type StreamTargetChunk } from "mediabunny";

interface ExportTarget {
  target: BufferTarget | StreamTarget;
  finish: () => Promise<Blob>;
}

const SCRATCH_PREFIX = "phosphor-studio-export-";
let cleaned = false;

/**
 * Drop scratch files left by earlier sessions. A file from this session is
 * kept until the page reloads, because deleting an OPFS entry invalidates the
 * `File` snapshot the download is still reading.
 */
async function cleanOldScratch(root: FileSystemDirectoryHandle) {
  if (cleaned) return;
  cleaned = true;

  try {
    for await (const name of root.keys()) {
      if (name.startsWith(SCRATCH_PREFIX)) {
        await root.removeEntry(name).catch(() => undefined);
      }
    }
  } catch {
    // Not fatal: the export can still use a fresh file.
  }
}

/**
 * Prefer the Origin Private File System so long exports never hold the whole
 * file in memory. Fall back to an in-memory buffer when it is unavailable.
 */
export async function createTarget(mimeType: string): Promise<ExportTarget> {
  if (typeof navigator !== "undefined" && navigator.storage?.getDirectory) {
    try {
      const root = await navigator.storage.getDirectory();
      await cleanOldScratch(root);

      const name = `${SCRATCH_PREFIX}${Date.now()}.tmp`;
      const handle = await root.getFileHandle(name, { create: true });
      const writable = await handle.createWritable();

      return {
        target: new StreamTarget(
          writable as unknown as WritableStream<StreamTargetChunk>
        ),
        // An OPFS File has an empty `type`, so re-wrap it to keep the MIME
        // type the download and the native save expect.
        finish: async () => {
          const file = await handle.getFile();
          return new Blob([file], { type: mimeType });
        },
      };
    } catch (err) {
      console.warn(
        "[Studio] OPFS export unavailable, buffering in memory",
        err
      );
    }
  }

  const target = new BufferTarget();
  return {
    target,
    finish: async () => {
      if (!target.buffer) throw new Error("The export produced no data");
      return new Blob([target.buffer], { type: mimeType });
    },
  };
}
