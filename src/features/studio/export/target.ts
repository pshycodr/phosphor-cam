import { BufferTarget, StreamTarget, type StreamTargetChunk } from "mediabunny";

interface ExportTarget {
  target: BufferTarget | StreamTarget;
  finish: () => Promise<Blob>;
}

/**
 * Prefer the Origin Private File System so long exports never hold the whole
 * file in memory. Fall back to an in-memory buffer when it is unavailable.
 */
export async function createTarget(
  fileName: string,
  mimeType: string
): Promise<ExportTarget> {
  if (typeof navigator !== "undefined" && navigator.storage?.getDirectory) {
    try {
      const root = await navigator.storage.getDirectory();
      const handle = await root.getFileHandle(fileName, { create: true });
      const writable = await handle.createWritable();

      return {
        target: new StreamTarget(
          writable as unknown as WritableStream<StreamTargetChunk>
        ),
        finish: async () => {
          const file = await handle.getFile();
          await root.removeEntry(fileName).catch(() => undefined);
          return file;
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
