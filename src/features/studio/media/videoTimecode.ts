/** `mm:ss.d`, or `h:mm:ss.d` for clips over an hour. Tabular in the UI. */
export function formatTimecode(seconds: number): string {
  const safe = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
  const total = Math.floor(safe);
  const tenths = Math.floor((safe - total) * 10);
  const secs = total % 60;
  const mins = Math.floor(total / 60) % 60;
  const hours = Math.floor(total / 3600);

  const ss = String(secs).padStart(2, "0");
  const mm = String(mins).padStart(2, "0");

  return hours > 0 ? `${hours}:${mm}:${ss}.${tenths}` : `${mm}:${ss}.${tenths}`;
}

export function clampTime(time: number, duration: number): number {
  if (!Number.isFinite(duration) || duration <= 0) return 0;
  return Math.min(duration, Math.max(0, time));
}
