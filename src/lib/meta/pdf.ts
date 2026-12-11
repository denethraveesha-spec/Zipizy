/** PDF document information: read, edit and remove. */
import { PDFDocument, PDFName, type PDFDict } from "@cantoo/pdf-lib";

export interface PdfInfo {
  title: string;
  author: string;
  subject: string;
  keywords: string;
  creator: string;
  producer: string;
  created: Date | null;
  modified: Date | null;
  hasXmp: boolean;
  pages: number;
}

async function open(bytes: Uint8Array) {
  try {
    return await PDFDocument.load(bytes, { updateMetadata: false });
  } catch (error) {
    const message = String((error as Error)?.message || error);
    if (/encrypt/i.test(message)) throw new Error("This PDF is password protected. Unlock it first with the Unlock PDF tool.");
    throw new Error("This PDF could not be opened. It may be damaged.");
  }
}

export async function readPdfInfo(bytes: Uint8Array): Promise<PdfInfo> {
  const doc = await open(bytes);
  return {
    title: doc.getTitle() ?? "",
    author: doc.getAuthor() ?? "",
    subject: doc.getSubject() ?? "",
    keywords: doc.getKeywords() ?? "",
    creator: doc.getCreator() ?? "",
    producer: doc.getProducer() ?? "",
    created: doc.getCreationDate() ?? null,
    modified: doc.getModificationDate() ?? null,
    hasXmp: !!doc.catalog.get(PDFName.of("Metadata")),
    pages: doc.getPageCount(),
  };
}

export interface PdfEdit {
  title: string;
  author: string;
  subject: string;
  keywords: string;
  creator: string;
  producer: string;
  created: Date | null;
  modified: Date | null;
  /** Remove the XMP block, which can hold an older copy of these values. */
  removeXmp: boolean;
}

export async function writePdfInfo(bytes: Uint8Array, edit: PdfEdit): Promise<Uint8Array> {
  const doc = await open(bytes);
  // pdf-lib keeps getInfoDict private; it's the only way to remove a single field.
  const info = (doc as unknown as { getInfoDict(): PDFDict }).getInfoDict();
  const set = (key: string, value: string, setter: (v: string) => void) => {
    if (value.trim()) setter(value.trim());
    else info.delete(PDFName.of(key));
  };
  set("Title", edit.title, (v) => doc.setTitle(v));
  set("Author", edit.author, (v) => doc.setAuthor(v));
  set("Subject", edit.subject, (v) => doc.setSubject(v));
  set("Keywords", edit.keywords, (v) => doc.setKeywords(v.split(/\s*[,;]\s*/).filter(Boolean)));
  set("Creator", edit.creator, (v) => doc.setCreator(v));
  set("Producer", edit.producer, (v) => doc.setProducer(v));
  if (edit.created) doc.setCreationDate(edit.created);
  else info.delete(PDFName.of("CreationDate"));
  if (edit.modified) doc.setModificationDate(edit.modified);
  else info.delete(PDFName.of("ModDate"));
  if (edit.removeXmp) doc.catalog.delete(PDFName.of("Metadata"));
  return doc.save({ useObjectStreams: false, updateFieldAppearances: false });
}

export function stripPdf(bytes: Uint8Array): Promise<Uint8Array> {
  return writePdfInfo(bytes, {
    title: "",
    author: "",
    subject: "",
    keywords: "",
    creator: "",
    producer: "",
    created: null,
    modified: null,
    removeXmp: true,
  });
}
