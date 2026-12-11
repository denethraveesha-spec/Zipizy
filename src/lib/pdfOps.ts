/** PDF changes built on pdf-lib. Kept free of browser APIs so they can be tested. */
import { PDFDocument, PDFDict, PDFName, PDFStream, StandardFonts, degrees, rgb, type PDFPage } from "@cantoo/pdf-lib";

export async function loadPdf(bytes: Uint8Array, password?: string): Promise<PDFDocument> {
  try {
    return await PDFDocument.load(bytes, { updateMetadata: false, ...(password ? { password } : {}) });
  } catch (error) {
    const message = String((error as Error)?.message || error);
    if (/password incorrect/i.test(message)) throw new Error("That password is not right.");
    if (/encrypt/i.test(message)) throw new Error("This PDF is password protected. Unlock it first with the Unlock PDF tool.");
    throw new Error("This PDF could not be opened. It may be damaged.");
  }
}

/** True when the file has a password or permission lock. */
export async function isEncrypted(bytes: Uint8Array): Promise<boolean> {
  try {
    const doc = await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false });
    return doc.isEncrypted;
  } catch {
    return false;
  }
}

/**
 * Remove the password from a PDF you can open. The owner (permissions)
 * password works too, and an empty password opens files that only limit
 * printing or copying.
 */
export async function unlockPdf(bytes: Uint8Array, password: string): Promise<Uint8Array> {
  let doc: PDFDocument;
  try {
    doc = await PDFDocument.load(bytes, { password, updateMetadata: false });
  } catch (error) {
    const message = String((error as Error)?.message || error);
    if (/password incorrect/i.test(message)) throw new Error(password ? "That password is not right." : "This PDF needs its password to open.");
    throw new Error("This PDF could not be opened. It may be damaged or use an unsupported lock.");
  }
  // Drop the old cross-reference streams and the lock dictionary so that the
  // saved file is a plain, unlocked PDF.
  for (const [ref, obj] of doc.context.enumerateIndirectObjects()) {
    const dict = obj instanceof PDFDict ? obj : obj instanceof PDFStream ? obj.dict : null;
    if (!dict) continue;
    const isXref = dict.get(PDFName.of("Type"))?.toString() === "/XRef";
    const isLock =
      dict.get(PDFName.of("Filter"))?.toString() === "/Standard" && dict.has(PDFName.of("O")) && dict.has(PDFName.of("U"));
    if (isXref || isLock) doc.context.delete(ref);
  }
  delete (doc.context.trailerInfo as { Encrypt?: unknown }).Encrypt;
  return doc.save();
}

export interface PageSpec {
  /** Zero-based page index in the source file. */
  index: number;
  /** Extra clockwise rotation in degrees (multiple of 90). */
  rotate: number;
}

/** Build a new PDF with pages in the given order, rotated as asked. */
export async function organizePdf(bytes: Uint8Array, pages: PageSpec[]): Promise<Uint8Array> {
  if (!pages.length) throw new Error("Keep at least one page.");
  const src = await loadPdf(bytes);
  const out = await PDFDocument.create({ updateMetadata: false });
  const copied = await out.copyPages(src, pages.map((p) => p.index));
  copied.forEach((page, i) => {
    const current = page.getRotation().angle;
    page.setRotation(degrees((((current + pages[i].rotate) % 360) + 360) % 360));
    out.addPage(page);
  });
  copyInfo(src, out);
  return out.save();
}

function copyInfo(src: PDFDocument, out: PDFDocument) {
  const title = src.getTitle();
  const author = src.getAuthor();
  if (title) out.setTitle(title);
  if (author) out.setAuthor(author);
}

export type Position = "tl" | "tc" | "tr" | "cl" | "cc" | "cr" | "bl" | "bc" | "br";

/**
 * Where to draw a box of boxW × boxH so it appears at `pos` on the page as
 * a viewer shows it, taking the page's rotation and crop box into account.
 * Returns the PDF-space origin and the rotation to draw with.
 */
export function placeOnPage(
  page: { width: number; height: number; x?: number; y?: number; rotation: number },
  pos: Position,
  box: { width: number; height: number },
  margin: number,
) {
  const r = ((page.rotation % 360) + 360) % 360;
  const W = page.width;
  const H = page.height;
  const VW = r === 90 || r === 270 ? H : W;
  const VH = r === 90 || r === 270 ? W : H;
  const bx = pos[1] === "l" ? margin : pos[1] === "r" ? VW - margin - box.width : (VW - box.width) / 2;
  const by = pos[0] === "b" ? margin : pos[0] === "t" ? VH - margin - box.height : (VH - box.height) / 2;
  let x = bx;
  let y = by;
  if (r === 90) [x, y] = [W - by, bx];
  else if (r === 180) [x, y] = [W - bx, H - by];
  else if (r === 270) [x, y] = [by, H - bx];
  return { x: x + (page.x ?? 0), y: y + (page.y ?? 0), rotate: r };
}

function visibleBox(page: PDFPage) {
  const box = page.getCropBox();
  return { width: box.width, height: box.height, x: box.x, y: box.y, rotation: page.getRotation().angle };
}

export interface PageNumberOptions {
  position: Position;
  /** Use {n} for the number and {total} for the page count. */
  format: string;
  start: number;
  fontSize: number;
  margin: number;
  skipFirst: boolean;
  /** Rendered PNGs for labels the built-in font cannot write, keyed by text. */
  fallbackImage?: (text: string) => Promise<{ png: Uint8Array; width: number; height: number }>;
}

export function pageLabel(format: string, n: number, total: number): string {
  return format.replace(/\{n\}/g, String(n)).replace(/\{total\}/g, String(total));
}

export async function addPageNumbers(bytes: Uint8Array, opts: PageNumberOptions): Promise<Uint8Array> {
  const doc = await loadPdf(bytes);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const charset = new Set(font.getCharacterSet());
  const pages = doc.getPages();
  const numbered = opts.skipFirst ? pages.length - 1 : pages.length;
  const lastNumber = opts.start + numbered - 1;
  for (const [i, page] of pages.entries()) {
    if (opts.skipFirst && i === 0) continue;
    const n = opts.start + i - (opts.skipFirst ? 1 : 0);
    const text = pageLabel(opts.format, n, lastNumber);
    const vb = visibleBox(page);
    const canEncode = [...text].every((ch) => charset.has(ch.codePointAt(0)!));
    if (canEncode) {
      const width = font.widthOfTextAtSize(text, opts.fontSize);
      const height = font.heightAtSize(opts.fontSize, { descender: false });
      const at = placeOnPage(vb, opts.position, { width, height }, opts.margin);
      page.drawText(text, { x: at.x, y: at.y, size: opts.fontSize, font, color: rgb(0.1, 0.1, 0.1), rotate: degrees(at.rotate) });
    } else if (opts.fallbackImage) {
      const img = await opts.fallbackImage(text);
      const embedded = await doc.embedPng(img.png);
      const height = opts.fontSize * 1.2;
      const width = (img.width / img.height) * height;
      const at = placeOnPage(vb, opts.position, { width, height }, opts.margin);
      page.drawImage(embedded, { x: at.x, y: at.y, width, height, rotate: degrees(at.rotate) });
    } else {
      throw new Error("This label uses letters the built-in font can't write.");
    }
  }
  return doc.save();
}

export interface StampOptions {
  png: Uint8Array;
  /** Stamp width as a share of the page's visible width (0..1). */
  widthShare: number;
  opacity: number;
  /** One spot, or several (used to tile the stamp across the page). */
  position: Position | Position[];
  margin: number;
  /** Extra angle in degrees, counter-clockwise, applied around the centre. */
  angle?: number;
  /** Which pages (1-based). Empty means all. */
  pages?: number[];
}

/** Draw an image (a rendered watermark or signature) onto pages. */
export async function stampImage(bytes: Uint8Array, opts: StampOptions): Promise<Uint8Array> {
  const doc = await loadPdf(bytes);
  const img = await doc.embedPng(opts.png);
  const all = doc.getPages();
  const targets = opts.pages?.length ? opts.pages.filter((p) => p >= 1 && p <= all.length).map((p) => all[p - 1]) : all;
  const spots = Array.isArray(opts.position) ? opts.position : [opts.position];
  for (const page of targets) {
    const vb = visibleBox(page);
    const vw = vb.rotation % 180 === 0 ? vb.width : vb.height;
    const width = vw * opts.widthShare;
    const height = (img.height / img.width) * width;
    const angle = opts.angle ?? 0;
    for (const spot of spots) {
      const at = placeOnPage(vb, spot, { width, height }, opts.margin);
      if (!angle) {
        page.drawImage(img, { x: at.x, y: at.y, width, height, opacity: opts.opacity, rotate: degrees(at.rotate) });
        continue;
      }
      // Turned stamps: fit the turned outline inside the page, then draw around its centre.
      const a = (angle * Math.PI) / 180;
      const bw = Math.abs(width * Math.cos(a)) + Math.abs(height * Math.sin(a));
      const bh = Math.abs(width * Math.sin(a)) + Math.abs(height * Math.cos(a));
      const box = placeOnPage(vb, spot, { width: bw, height: bh }, opts.margin);
      const base = (box.rotate * Math.PI) / 180;
      const total = base + a;
      const cx = box.x + (bw / 2) * Math.cos(base) - (bh / 2) * Math.sin(base);
      const cy = box.y + (bw / 2) * Math.sin(base) + (bh / 2) * Math.cos(base);
      const x = cx - (width / 2) * Math.cos(total) + (height / 2) * Math.sin(total);
      const y = cy - (width / 2) * Math.sin(total) - (height / 2) * Math.cos(total);
      page.drawImage(img, { x, y, width, height, opacity: opts.opacity, rotate: degrees(at.rotate + angle) });
    }
  }
  return doc.save();
}

/** Place an image at an exact spot given in share-of-page units from the top left of the page as shown. */
export async function placeImageAt(
  bytes: Uint8Array,
  png: Uint8Array,
  placements: { page: number; left: number; top: number; width: number }[],
): Promise<Uint8Array> {
  const doc = await loadPdf(bytes);
  const img = await doc.embedPng(png);
  const pages = doc.getPages();
  for (const p of placements) {
    const page = pages[p.page - 1];
    if (!page) continue;
    const vb = visibleBox(page);
    const r = ((vb.rotation % 360) + 360) % 360;
    const VW = r % 180 === 0 ? vb.width : vb.height;
    const VH = r % 180 === 0 ? vb.height : vb.width;
    const width = p.width * VW;
    const height = (img.height / img.width) * width;
    const bx = p.left * VW;
    const by = VH - p.top * VH - height;
    let x = bx;
    let y = by;
    if (r === 90) [x, y] = [vb.width - by, bx];
    else if (r === 180) [x, y] = [vb.width - bx, vb.height - by];
    else if (r === 270) [x, y] = [by, vb.height - bx];
    page.drawImage(img, { x: x + vb.x, y: y + vb.y, width, height, rotate: degrees(r) });
  }
  return doc.save();
}

/** Make a PDF from page images (used by Compress), one image per page at the given size in points. */
export async function imagesToPdf(pages: { jpeg: Uint8Array; width: number; height: number }[]): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  for (const p of pages) {
    const img = await doc.embedJpg(p.jpeg);
    const page = doc.addPage([p.width, p.height]);
    page.drawImage(img, { x: 0, y: 0, width: p.width, height: p.height });
  }
  return doc.save();
}

/** Re-save without changing pages, packing objects tighter. Often a little smaller. */
export async function repackPdf(bytes: Uint8Array): Promise<Uint8Array> {
  const doc = await loadPdf(bytes);
  return doc.save({ useObjectStreams: true });
}

/** Parse "1-3, 5, 8-" into 1-based page numbers within 1..total. */
export function parsePageRange(text: string, total: number): number[] {
  const t = text.trim();
  if (!t) return Array.from({ length: total }, (_, i) => i + 1);
  const out = new Set<number>();
  for (const part of t.split(/[,;\s]+/).filter(Boolean)) {
    const m = /^(\d*)\s*-\s*(\d*)$/.exec(part);
    if (m) {
      const a = m[1] ? Number(m[1]) : 1;
      const b = m[2] ? Number(m[2]) : total;
      if (a > b) throw new Error(`“${part}” goes backwards.`);
      for (let i = Math.max(1, a); i <= Math.min(total, b); i++) out.add(i);
    } else if (/^\d+$/.test(part)) {
      const n = Number(part);
      if (n >= 1 && n <= total) out.add(n);
    } else throw new Error(`“${part}” is not a page number or range.`);
  }
  if (!out.size) throw new Error(`Those pages are not in this file (it has ${total}).`);
  return [...out].sort((a, b) => a - b);
}
