/**
 * PNG metadata: read and rewrite the text chunks (tEXt, iTXt, zTXt), the
 * eXIf chunk and the tIME chunk, keeping the image data as it is.
 */
import { ascii, concat, crc32, latin1Bytes } from "./bytes.ts";

export interface PngChunk {
  type: string;
  data: Uint8Array;
}

const SIGNATURE = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const METADATA_TYPES = new Set(["tEXt", "iTXt", "zTXt", "eXIf", "tIME"]);

export function readPngChunks(bytes: Uint8Array): PngChunk[] {
  for (let i = 0; i < 8; i++) if (bytes[i] !== SIGNATURE[i]) throw new Error("This is not a PNG file.");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const chunks: PngChunk[] = [];
  let offset = 8;
  while (offset + 12 <= bytes.length) {
    const length = view.getUint32(offset);
    const type = ascii(bytes, offset + 4, 4);
    if (offset + 12 + length > bytes.length) throw new Error("This PNG file is damaged or cut short.");
    chunks.push({ type, data: bytes.subarray(offset + 8, offset + 8 + length) });
    offset += 12 + length;
    if (type === "IEND") break;
  }
  if (!chunks.length || chunks[0].type !== "IHDR") throw new Error("This PNG file is damaged.");
  return chunks;
}

export function writePngChunks(chunks: PngChunk[]): Uint8Array {
  const parts: Uint8Array[] = [SIGNATURE];
  for (const chunk of chunks) {
    const head = new Uint8Array(8);
    const view = new DataView(head.buffer);
    view.setUint32(0, chunk.data.length);
    head.set(latin1Bytes(chunk.type), 4);
    const body = concat([head.subarray(4), chunk.data]);
    const tail = new Uint8Array(4);
    new DataView(tail.buffer).setUint32(0, crc32(body));
    parts.push(head.subarray(0, 4), body, tail);
  }
  return concat(parts);
}

export interface PngText {
  keyword: string;
  value: string;
  /** Chunk type it came from. Compressed zTXt values are shown as a note. */
  type: string;
}

export function readPngText(chunks: PngChunk[]): PngText[] {
  const out: PngText[] = [];
  const utf8 = new TextDecoder();
  for (const chunk of chunks) {
    const d = chunk.data;
    const zero = d.indexOf(0);
    if (zero < 0) continue;
    const keyword = ascii(d, 0, zero);
    if (chunk.type === "tEXt") {
      out.push({ keyword, value: ascii(d, zero + 1, d.length - zero - 1), type: "tEXt" });
    } else if (chunk.type === "iTXt") {
      const compressed = d[zero + 1] === 1;
      let p = zero + 3;
      p = d.indexOf(0, p) + 1; // language tag
      p = d.indexOf(0, p) + 1; // translated keyword
      out.push({
        keyword,
        value: compressed ? "(compressed text)" : utf8.decode(d.subarray(p)),
        type: "iTXt",
      });
    } else if (chunk.type === "zTXt") {
      out.push({ keyword, value: "(compressed text)", type: "zTXt" });
    }
  }
  return out;
}

export function readPngTime(chunks: PngChunk[]): string | undefined {
  const chunk = chunks.find((c) => c.type === "tIME");
  if (!chunk || chunk.data.length < 7) return undefined;
  const d = chunk.data;
  const year = (d[0] << 8) | d[1];
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${year}-${pad(d[2])}-${pad(d[3])}T${pad(d[4])}:${pad(d[5])}:${pad(d[6])}Z`;
}

function iTXtChunk(keyword: string, value: string): PngChunk {
  const key = latin1Bytes(keyword.replace(/[^\x20-\x7e]/g, "").slice(0, 79) || "Comment");
  const text = new TextEncoder().encode(value);
  // keyword \0 compressionFlag compressionMethod language \0 translated \0 text
  return { type: "iTXt", data: concat([key, new Uint8Array([0, 0, 0, 0, 0]), text]) };
}

function timeChunk(date: Date): PngChunk {
  const y = date.getUTCFullYear();
  return {
    type: "tIME",
    data: new Uint8Array([
      y >> 8,
      y & 0xff,
      date.getUTCMonth() + 1,
      date.getUTCDate(),
      date.getUTCHours(),
      date.getUTCMinutes(),
      date.getUTCSeconds(),
    ]),
  };
}

export interface PngEdit {
  /** Text fields to keep or set. Empty values are dropped. */
  text: { keyword: string; value: string }[];
  /** Last modification time stored in the file, or null to remove it. */
  time: Date | null;
  /** Keep the EXIF block (camera details, GPS) if there is one. */
  keepExif: boolean;
}

/** Rebuild a PNG with the given metadata, keeping image data and colour info. */
export function editPng(bytes: Uint8Array, edit: PngEdit): Uint8Array {
  const chunks = readPngChunks(bytes);
  const kept = chunks.filter((c) => !METADATA_TYPES.has(c.type) || (c.type === "eXIf" && edit.keepExif));
  const extra: PngChunk[] = edit.text
    .filter((t) => t.keyword.trim() && t.value.trim())
    .map((t) => iTXtChunk(t.keyword.trim(), t.value));
  if (edit.time) extra.push(timeChunk(edit.time));
  const iend = kept.findIndex((c) => c.type === "IEND");
  kept.splice(iend < 0 ? kept.length : iend, 0, ...extra);
  return writePngChunks(kept);
}

export function stripPng(bytes: Uint8Array): Uint8Array {
  return editPng(bytes, { text: [], time: null, keepExif: false });
}
