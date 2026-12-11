/** Browser-side image decode and encode used by the image tools. */
import { canvasToBlob, loadImage } from "./ui";

export interface Decoded {
  source: CanvasImageSource;
  width: number;
  height: number;
  close(): void;
}

export function isHeic(file: File): boolean {
  return /image\/hei[cf]/i.test(file.type) || /\.(heic|heif)$/i.test(file.name);
}

/** Decode any image the browser supports, plus HEIC/HEIF photos from iPhones. */
export async function decodeFile(file: File): Promise<Decoded> {
  let blob: Blob = file;
  if (isHeic(file)) {
    const heic2any = (await import("heic2any")).default;
    const out = await heic2any({ blob: file, toType: "image/png" });
    blob = Array.isArray(out) ? out[0] : out;
  }
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(blob, { imageOrientation: "from-image" } as ImageBitmapOptions);
      return { source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
    } catch {
      // fall through to <img>, which supports a few more formats in some browsers
    }
  }
  const img = await loadImage(blob);
  return { source: img, width: img.naturalWidth, height: img.naturalHeight, close: () => {} };
}

export function makeCanvas(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  return c;
}

const supportCache = new Map<string, boolean>();

/** Whether this browser can encode the given type (WebP and AVIF vary). */
export async function canEncode(type: string): Promise<boolean> {
  if (supportCache.has(type)) return supportCache.get(type)!;
  const c = makeCanvas(2, 2);
  let ok = false;
  try {
    const blob = await canvasToBlob(c, type, 0.8);
    ok = blob.type === type;
  } catch {
    ok = false;
  }
  supportCache.set(type, ok);
  return ok;
}

export const extensionFor: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/avif": ".avif",
};

/** Output type for "keep the same format": HEIC, GIF, BMP and others become JPEG or PNG. */
export function keepType(file: File): string {
  if (/jpe?g/i.test(file.type)) return "image/jpeg";
  if (/png/i.test(file.type)) return "image/png";
  if (/webp/i.test(file.type)) return "image/webp";
  if (/avif/i.test(file.type)) return "image/avif";
  if (/gif|bmp|svg|ico/i.test(file.type)) return "image/png";
  return "image/jpeg";
}

/** Draw onto a canvas, filling transparency for formats that have none. */
export function drawTo(
  canvas: HTMLCanvasElement,
  img: Decoded,
  rect: { sx: number; sy: number; sw: number; sh: number; dx: number; dy: number; dw: number; dh: number },
  background: string | null,
) {
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (background) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img.source, rect.sx, rect.sy, rect.sw, rect.sh, rect.dx, rect.dy, rect.dw, rect.dh);
  return ctx;
}

/** Bundle several blobs into one ZIP. */
export async function zipBlobs(files: { name: string; blob: Blob }[]): Promise<Blob> {
  const { zipSync } = await import("fflate");
  const used = new Set<string>();
  const entries: Record<string, [Uint8Array, { level: 0 }]> = {};
  for (const f of files) {
    let name = f.name;
    let i = 2;
    while (used.has(name.toLowerCase())) name = f.name.replace(/(\.[^.]+)?$/, ` (${i++})$1`);
    used.add(name.toLowerCase());
    entries[name] = [new Uint8Array(await f.blob.arrayBuffer()), { level: 0 }];
  }
  return new Blob([zipSync(entries) as BlobPart], { type: "application/zip" });
}
