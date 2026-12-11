/** Straighten a photographed page: map four corners onto a flat rectangle. */
export type Point = { x: number; y: number };

/** Solve the 3×3 projective transform that sends each src point to its dst point. */
export function homography(src: Point[], dst: Point[]): number[] {
  // 8 equations, unknowns h0..h7 (h8 = 1).
  const A: number[][] = [];
  for (let i = 0; i < 4; i++) {
    const { x, y } = src[i];
    const { x: u, y: v } = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u]);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y, v]);
  }
  // Gaussian elimination with partial pivoting.
  for (let c = 0; c < 8; c++) {
    let pivot = c;
    for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[pivot][c])) pivot = r;
    if (Math.abs(A[pivot][c]) < 1e-12) throw new Error("Those corners don't make a page shape.");
    [A[c], A[pivot]] = [A[pivot], A[c]];
    for (let r = 0; r < 8; r++) {
      if (r === c) continue;
      const f = A[r][c] / A[c][c];
      for (let k = c; k < 9; k++) A[r][k] -= f * A[c][k];
    }
  }
  return [...A.map((row, i) => row[8] / row[i]), 1];
}

export function apply(h: number[], p: Point): Point {
  const w = h[6] * p.x + h[7] * p.y + h[8];
  return { x: (h[0] * p.x + h[1] * p.y + h[2]) / w, y: (h[3] * p.x + h[4] * p.y + h[5]) / w };
}

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** Output size for corners given in order top-left, top-right, bottom-right, bottom-left. */
export function flatSize(q: Point[], maxSide = 2400): { width: number; height: number } {
  let width = Math.max(dist(q[0], q[1]), dist(q[3], q[2]));
  let height = Math.max(dist(q[0], q[3]), dist(q[1], q[2]));
  const s = Math.min(1, maxSide / Math.max(width, height));
  width = Math.max(1, Math.round(width * s));
  height = Math.max(1, Math.round(height * s));
  return { width, height };
}

/** Warp RGBA pixels inside quad `q` of the source into a width × height image. */
export function warp(
  src: { data: Uint8ClampedArray; width: number; height: number },
  q: Point[],
  width: number,
  height: number,
): Uint8ClampedArray {
  // Map output pixels back to the source.
  const h = homography(
    [{ x: 0, y: 0 }, { x: width, y: 0 }, { x: width, y: height }, { x: 0, y: height }],
    q,
  );
  const out = new Uint8ClampedArray(width * height * 4);
  const sw = src.width;
  const sh = src.height;
  const d = src.data;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const w = h[6] * px + h[7] * py + h[8];
      let sx = (h[0] * px + h[1] * py + h[2]) / w - 0.5;
      let sy = (h[3] * px + h[4] * py + h[5]) / w - 0.5;
      sx = Math.min(sw - 1, Math.max(0, sx));
      sy = Math.min(sh - 1, Math.max(0, sy));
      const x0 = Math.floor(sx);
      const y0 = Math.floor(sy);
      const x1 = Math.min(sw - 1, x0 + 1);
      const y1 = Math.min(sh - 1, y0 + 1);
      const fx = sx - x0;
      const fy = sy - y0;
      const o = (y * width + x) * 4;
      const i00 = (y0 * sw + x0) * 4;
      const i10 = (y0 * sw + x1) * 4;
      const i01 = (y1 * sw + x0) * 4;
      const i11 = (y1 * sw + x1) * 4;
      for (let c = 0; c < 4; c++) {
        const top = d[i00 + c] + (d[i10 + c] - d[i00 + c]) * fx;
        const bottom = d[i01 + c] + (d[i11 + c] - d[i01 + c]) * fx;
        out[o + c] = top + (bottom - top) * fy;
      }
    }
  }
  return out;
}

/**
 * Even out lighting so the paper turns white: divide each pixel by a blurred
 * copy (the "background"). `background` must be the same size as `data`.
 */
export function whitenPaper(data: Uint8ClampedArray, background: Uint8ClampedArray, mode: "color" | "gray" | "bw") {
  for (let i = 0; i < data.length; i += 4) {
    const bl = Math.max(1, (background[i] * 299 + background[i + 1] * 587 + background[i + 2] * 114) / 1000);
    if (mode === "color") {
      for (let c = 0; c < 3; c++) {
        const bgc = Math.max(1, background[i + c]);
        data[i + c] = Math.min(255, Math.pow(data[i + c] / bgc, 1.6) * 255);
      }
    } else {
      const l = (data[i] * 299 + data[i + 1] * 587 + data[i + 2] * 114) / 1000;
      const n = Math.min(1, l / bl);
      const value = mode === "bw" ? (n > 0.78 ? 255 : 0) : Math.pow(n, 2.2) * 255;
      data[i] = data[i + 1] = data[i + 2] = value;
    }
  }
}
