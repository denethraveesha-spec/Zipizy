/** Browser helpers shared by the PDF tool pages. */
import { isEncrypted, unlockPdf } from "./pdfOps";
import { openPdf, renderPage, closePdf } from "./pdfjs";

export async function readBytes(file: Blob): Promise<Uint8Array> {
  return new Uint8Array(await file.arrayBuffer());
}

/**
 * Get a file ready for editing. Files that only limit printing or copying
 * open without a password, so they are unlocked quietly. Files that need a
 * password to open are refused with a pointer to the Unlock tool.
 */
export async function prepareForEdit(file: File): Promise<Uint8Array> {
  if (!/\.pdf$/i.test(file.name) && file.type !== "application/pdf") throw new Error("Please choose a PDF file.");
  const bytes = await readBytes(file);
  if (!(await isEncrypted(bytes))) return bytes;
  try {
    return await unlockPdf(bytes, "");
  } catch {
    throw new Error("This PDF needs a password to open. Remove it first with Unlock PDF, then come back.");
  }
}

/** Draw page `n` of a PDF into an existing canvas, fitted to maxWidth CSS pixels. */
export async function previewInto(canvas: HTMLCanvasElement, bytes: Uint8Array, n = 1, maxWidth = 640) {
  const doc = await openPdf(bytes);
  try {
    const page = await doc.getPage(Math.min(Math.max(1, n), doc.numPages));
    const base = page.getViewport({ scale: 1 });
    const scale = (maxWidth / base.width) * Math.min(2, window.devicePixelRatio || 1);
    const drawn = await renderPage(page, scale);
    canvas.width = drawn.width;
    canvas.height = drawn.height;
    canvas.getContext("2d")!.drawImage(drawn, 0, 0);
  } finally {
    await closePdf(doc);
  }
}

export async function canvasPng(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not draw the image."))), "image/png"),
  );
  return readBytes(blob);
}

/** Crop a canvas to its non-transparent pixels, with a little padding. */
export function trimCanvas(source: HTMLCanvasElement, pad = 6): HTMLCanvasElement | null {
  const ctx = source.getContext("2d")!;
  const { width, height } = source;
  const data = ctx.getImageData(0, 0, width, height).data;
  let minX = width, minY = height, maxX = -1, maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 8) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return null;
  minX = Math.max(0, minX - pad);
  minY = Math.max(0, minY - pad);
  maxX = Math.min(width - 1, maxX + pad);
  maxY = Math.min(height - 1, maxY + pad);
  const out = document.createElement("canvas");
  out.width = maxX - minX + 1;
  out.height = maxY - minY + 1;
  out.getContext("2d")!.drawImage(source, minX, minY, out.width, out.height, 0, 0, out.width, out.height);
  return out;
}

export interface TextImageOptions {
  color?: string;
  /** Font size in canvas pixels. Bigger means sharper. */
  size?: number;
  weight?: string;
  family?: string;
}

/** Render text (any language) into a tightly cropped transparent PNG. */
export async function textImage(text: string, opts: TextImageOptions = {}) {
  const size = opts.size ?? 96;
  const font = `${opts.weight ?? "600"} ${size}px ${opts.family ?? "system-ui, -apple-system, 'Segoe UI', Roboto, 'Noto Sans', sans-serif"}`;
  const lines = text.split("\n");
  const probe = document.createElement("canvas").getContext("2d")!;
  probe.font = font;
  const width = Math.ceil(Math.max(...lines.map((l) => probe.measureText(l).width), 1)) + size;
  const lineHeight = Math.ceil(size * 1.3);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = lineHeight * lines.length + size;
  const ctx = canvas.getContext("2d")!;
  ctx.font = font;
  ctx.fillStyle = opts.color ?? "#111111";
  ctx.textBaseline = "top";
  lines.forEach((line, i) => ctx.fillText(line, size / 2, size / 2 + i * lineHeight));
  const trimmed = trimCanvas(canvas, Math.round(size * 0.08)) ?? canvas;
  return { png: await canvasPng(trimmed), width: trimmed.width, height: trimmed.height, canvas: trimmed };
}

export function baseName(name: string) {
  return name.replace(/\.pdf$/i, "") || "document";
}
