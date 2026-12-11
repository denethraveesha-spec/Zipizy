/** WebP metadata: find and remove the EXIF and XMP chunks. */
import { ascii, concat, latin1Bytes } from "./bytes.ts";

interface RiffChunk {
  type: string;
  data: Uint8Array;
}

function readChunks(bytes: Uint8Array): RiffChunk[] {
  if (ascii(bytes, 0, 4) !== "RIFF" || ascii(bytes, 8, 4) !== "WEBP") throw new Error("This is not a WebP file.");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const chunks: RiffChunk[] = [];
  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const type = ascii(bytes, offset, 4);
    const size = view.getUint32(offset + 4, true);
    if (offset + 8 + size > bytes.length) throw new Error("This WebP file is damaged or cut short.");
    chunks.push({ type, data: bytes.subarray(offset + 8, offset + 8 + size) });
    offset += 8 + size + (size & 1);
  }
  return chunks;
}

export function webpInfo(bytes: Uint8Array) {
  const chunks = readChunks(bytes);
  const exif = chunks.find((c) => c.type === "EXIF");
  const xmp = chunks.find((c) => c.type === "XMP ");
  return {
    hasExif: !!exif,
    hasXmp: !!xmp,
    exifSize: exif?.data.length ?? 0,
    xmpSize: xmp?.data.length ?? 0,
    xmp: xmp ? new TextDecoder().decode(xmp.data) : "",
  };
}

export function stripWebp(bytes: Uint8Array): Uint8Array {
  const chunks = readChunks(bytes).filter((c) => c.type !== "EXIF" && c.type !== "XMP ");
  const parts: Uint8Array[] = [];
  for (const chunk of chunks) {
    let data = chunk.data;
    if (chunk.type === "VP8X" && data.length >= 1) {
      data = data.slice();
      data[0] &= ~(0x08 | 0x04); // clear EXIF and XMP flags
    }
    const head = new Uint8Array(8);
    head.set(latin1Bytes(chunk.type), 0);
    new DataView(head.buffer).setUint32(4, data.length, true);
    parts.push(head, data);
    if (data.length & 1) parts.push(new Uint8Array(1));
  }
  const body = concat(parts);
  const header = new Uint8Array(12);
  header.set(latin1Bytes("RIFF"), 0);
  new DataView(header.buffer).setUint32(4, body.length + 4, true);
  header.set(latin1Bytes("WEBP"), 8);
  return concat([header, body]);
}
