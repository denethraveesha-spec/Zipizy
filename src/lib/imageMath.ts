/** Pure helpers for the image tools (testable without a browser). */

export interface Size {
  width: number;
  height: number;
}

export type FitMode = "contain" | "cover" | "stretch";

/** Work out the output size for a resize request. Never returns 0. */
export function targetSize(
  src: Size,
  opts: { mode: "percent"; percent: number } | { mode: "pixels"; width?: number; height?: number; keepAspect: boolean },
): Size {
  const clamp = (n: number) => Math.max(1, Math.min(16384, Math.round(n)));
  if (opts.mode === "percent") {
    const f = Math.max(0.01, opts.percent / 100);
    return { width: clamp(src.width * f), height: clamp(src.height * f) };
  }
  const w = opts.width && opts.width > 0 ? opts.width : 0;
  const h = opts.height && opts.height > 0 ? opts.height : 0;
  if (!w && !h) return { width: src.width, height: src.height };
  if (opts.keepAspect) {
    if (w && h) {
      const scale = Math.min(w / src.width, h / src.height);
      return { width: clamp(src.width * scale), height: clamp(src.height * scale) };
    }
    if (w) return { width: clamp(w), height: clamp((src.height * w) / src.width) };
    return { width: clamp((src.width * h) / src.height), height: clamp(h) };
  }
  return { width: clamp(w || src.width), height: clamp(h || src.height) };
}

/** Scale down so the longest side is at most maxSide (0 = no limit). */
export function limitSize(src: Size, maxSide: number): Size {
  if (!maxSide || Math.max(src.width, src.height) <= maxSide) return { ...src };
  const s = maxSide / Math.max(src.width, src.height);
  return { width: Math.max(1, Math.round(src.width * s)), height: Math.max(1, Math.round(src.height * s)) };
}

/** Source rectangle for drawing src into dst with the given fit. */
export function fitRect(src: Size, dst: Size, fit: FitMode) {
  if (fit === "stretch") return { sx: 0, sy: 0, sw: src.width, sh: src.height, dx: 0, dy: 0, dw: dst.width, dh: dst.height };
  const scale = fit === "cover" ? Math.max(dst.width / src.width, dst.height / src.height) : Math.min(dst.width / src.width, dst.height / src.height);
  if (fit === "cover") {
    const sw = dst.width / scale;
    const sh = dst.height / scale;
    return { sx: (src.width - sw) / 2, sy: (src.height - sh) / 2, sw, sh, dx: 0, dy: 0, dw: dst.width, dh: dst.height };
  }
  const dw = src.width * scale;
  const dh = src.height * scale;
  return { sx: 0, sy: 0, sw: src.width, sh: src.height, dx: (dst.width - dw) / 2, dy: (dst.height - dh) / 2, dw, dh };
}

/**
 * Find the highest quality whose encoded size fits in targetBytes, by binary
 * search. encode(q) returns the size at quality q (0..1).
 */
export async function searchQuality(
  encode: (quality: number) => Promise<number>,
  targetBytes: number,
  { min = 0.05, max = 0.95, steps = 7 } = {},
): Promise<{ quality: number; size: number; fits: boolean }> {
  let lo = min;
  let hi = max;
  let best: { quality: number; size: number } | null = null;
  const top = await encode(hi);
  if (top <= targetBytes) return { quality: hi, size: top, fits: true };
  for (let i = 0; i < steps; i++) {
    const mid = (lo + hi) / 2;
    const size = await encode(mid);
    if (size <= targetBytes) {
      best = { quality: mid, size };
      lo = mid;
    } else hi = mid;
  }
  if (best) return { ...best, fits: true };
  const size = await encode(min);
  return { quality: min, size, fits: size <= targetBytes };
}

export interface CollageCell {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Layouts are lists of cells in a 0..1 unit square. */
export const collageLayouts: Record<string, { name: string; cells: CollageCell[] }> = {
  "2h": { name: "2 side by side", cells: [{ x: 0, y: 0, w: 0.5, h: 1 }, { x: 0.5, y: 0, w: 0.5, h: 1 }] },
  "2v": { name: "2 stacked", cells: [{ x: 0, y: 0, w: 1, h: 0.5 }, { x: 0, y: 0.5, w: 1, h: 0.5 }] },
  "3l": { name: "1 large + 2", cells: [{ x: 0, y: 0, w: 0.6, h: 1 }, { x: 0.6, y: 0, w: 0.4, h: 0.5 }, { x: 0.6, y: 0.5, w: 0.4, h: 0.5 }] },
  "3h": { name: "3 in a row", cells: [0, 1, 2].map((i) => ({ x: i / 3, y: 0, w: 1 / 3, h: 1 })) },
  "4g": { name: "2 × 2 grid", cells: [0, 1, 2, 3].map((i) => ({ x: (i % 2) / 2, y: Math.floor(i / 2) / 2, w: 0.5, h: 0.5 })) },
  "4t": { name: "1 top + 3", cells: [{ x: 0, y: 0, w: 1, h: 0.6 }, ...[0, 1, 2].map((i) => ({ x: i / 3, y: 0.6, w: 1 / 3, h: 0.4 }))] },
  "6g": { name: "3 × 2 grid", cells: [0, 1, 2, 3, 4, 5].map((i) => ({ x: (i % 3) / 3, y: Math.floor(i / 3) / 2, w: 1 / 3, h: 0.5 })) },
  "9g": { name: "3 × 3 grid", cells: Array.from({ length: 9 }, (_, i) => ({ x: (i % 3) / 3, y: Math.floor(i / 3) / 3, w: 1 / 3, h: 1 / 3 })) },
};

/** Pixel rectangles for a layout with a gap (in px) between and around cells. */
export function layoutCells(layout: CollageCell[], size: Size, gap: number) {
  return layout.map((c) => {
    const x0 = Math.round(c.x * size.width);
    const y0 = Math.round(c.y * size.height);
    const x1 = Math.round((c.x + c.w) * size.width);
    const y1 = Math.round((c.y + c.h) * size.height);
    const left = c.x === 0 ? gap : gap / 2;
    const top = c.y === 0 ? gap : gap / 2;
    const right = c.x + c.w >= 0.999 ? gap : gap / 2;
    const bottom = c.y + c.h >= 0.999 ? gap : gap / 2;
    return { x: x0 + left, y: y0 + top, w: Math.max(1, x1 - x0 - left - right), h: Math.max(1, y1 - y0 - top - bottom) };
  });
}
