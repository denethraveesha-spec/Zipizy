/** Loads pdf.js on demand and renders pages to canvases. */
import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { appUrl } from "./ui";

let lib: typeof import("pdfjs-dist") | null = null;

export async function pdfjs() {
  if (!lib) {
    lib = await import("pdfjs-dist");
    lib.GlobalWorkerOptions.workerSrc = workerUrl;
  }
  return lib;
}

export class PasswordNeeded extends Error {
  constructor(public wrong: boolean) {
    super(wrong ? "That password is not right." : "This PDF needs a password to open.");
  }
}

/** Open a PDF for viewing. Pass a password for protected files. */
export async function openPdf(data: Uint8Array, password?: string): Promise<PDFDocumentProxy> {
  const p = await pdfjs();
  const task = p.getDocument({
    data: data.slice(),
    password,
    cMapUrl: appUrl("/vendor/pdfjs/cmaps/"),
    cMapPacked: true,
    standardFontDataUrl: appUrl("/vendor/pdfjs/standard_fonts/"),
    wasmUrl: appUrl("/vendor/pdfjs/wasm/"),
    iccUrl: appUrl("/vendor/pdfjs/iccs/"),
    isEvalSupported: false,
  } as Parameters<typeof p.getDocument>[0]);
  try {
    return await task.promise;
  } catch (error) {
    const e = error as { name?: string; code?: number };
    if (e?.name === "PasswordException") throw new PasswordNeeded(e.code === 2);
    throw new Error("This PDF could not be opened. It may be damaged.");
  }
}

/** Render one page into a new canvas at the given scale (1 = 72 dpi). */
export async function renderPage(page: PDFPageProxy, scale: number, background = "#ffffff"): Promise<HTMLCanvasElement> {
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport, canvas } as Parameters<PDFPageProxy["render"]>[0]).promise;
  return canvas;
}

/** Render a small thumbnail no wider than maxWidth. */
export async function thumbnail(doc: PDFDocumentProxy, pageNumber: number, maxWidth = 160): Promise<HTMLCanvasElement> {
  const page = await doc.getPage(pageNumber);
  const base = page.getViewport({ scale: 1 });
  const c = await renderPage(page, Math.min(2, maxWidth / base.width) * (window.devicePixelRatio > 1 ? 1.5 : 1));
  page.cleanup();
  return c;
}

/** Free a document opened with openPdf, including its worker. */
export async function closePdf(doc: PDFDocumentProxy | null | undefined) {
  if (doc) await doc.loadingTask.destroy();
}
