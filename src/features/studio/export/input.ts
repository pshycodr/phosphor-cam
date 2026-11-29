import { ALL_FORMATS, BlobSource, Input } from "mediabunny";

import type { LoadedVideoSource } from "../media/types";

/**
 * Wrap a loaded clip in a mediabunny input. File uploads read straight from
 * disk; the bundled sample and other URL sources are fetched once so the same
 * offline encoder can be used for both.
 */
export async function openVideoInput(
  source: LoadedVideoSource
): Promise<Input> {
  if (source.file) {
    return new Input({
      source: new BlobSource(source.file),
      formats: ALL_FORMATS,
    });
  }

  const response = await fetch(source.url);
  if (!response.ok) {
    throw new Error("This video could not be read for export.");
  }

  const blob = await response.blob();
  return new Input({ source: new BlobSource(blob), formats: ALL_FORMATS });
}
