export function isCanceled(err: unknown): boolean {
  return err instanceof DOMException && err.name === "AbortError";
}

export function throwIfCanceled(signal: AbortSignal) {
  if (signal.aborted) throw new DOMException("Export canceled", "AbortError");
}
