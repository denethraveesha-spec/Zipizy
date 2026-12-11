/** Times for the audio and video tools. Pure, for tests. */

/** "1:02:03.5", "2:03", "75" or "75.2" → seconds. NaN when it can't be read. */
export function parseTime(text: string): number {
  const t = text.trim().replace(",", ".");
  if (!t) return NaN;
  if (!/^\d+(:\d{1,2}){0,2}(\.\d+)?$/.test(t)) return NaN;
  const parts = t.split(":").map(Number);
  if (parts.slice(1).some((p) => p >= 60)) return NaN;
  return parts.reduce((total, p) => total * 60 + p, 0);
}

/** Seconds → "m:ss.s" or "h:mm:ss.s". */
export function formatTime(seconds: number, decimals = 1): string {
  if (!Number.isFinite(seconds) || seconds < 0) seconds = 0;
  const factor = 10 ** decimals;
  const rounded = Math.round(seconds * factor) / factor;
  const h = Math.floor(rounded / 3600);
  const m = Math.floor((rounded % 3600) / 60);
  const s = rounded % 60;
  const sec = (s < 10 ? "0" : "") + s.toFixed(decimals);
  return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}

/** Frame times for a GIF between start and end at fps, plus each frame's delay in ms. */
export function frameTimes(start: number, end: number, fps: number): { times: number[]; delay: number } {
  if (!(end > start)) throw new Error("The end must be after the start.");
  const count = Math.max(1, Math.floor((end - start) * fps));
  return { times: Array.from({ length: count }, (_, i) => start + (i + 0.5) / fps), delay: Math.round(1000 / fps) };
}

/** Video bitrate (bits/s) that lands near a target file size. */
export function bitrateFor(targetBytes: number, seconds: number, audioBitrate = 96_000): number {
  if (!(seconds > 0)) return 1_000_000;
  const total = (targetBytes * 8 * 0.95) / seconds;
  return Math.max(150_000, Math.round(total - audioBitrate));
}
