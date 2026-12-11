/** Make and read ZIP files on the device (fflate). Pure, for tests. */
import { zipSync, unzipSync, strFromU8, type Zippable } from "fflate";

export interface ZipEntry {
  name: string;
  size: number;
  compressedSize: number;
  dir: boolean;
  encrypted: boolean;
  method: number;
}

const decoder = new TextDecoder();
/** Read the central directory, so we can list a ZIP without unpacking it. */
export function listZip(bytes: Uint8Array): ZipEntry[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  // End of central directory: signature 0x06054b50, within the last 64 KB + 22 bytes.
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("This isn't a ZIP file, or it's damaged.");
  let count = view.getUint16(eocd + 10, true);
  let offset = view.getUint32(eocd + 16, true);
  // ZIP64
  if (offset === 0xffffffff || count === 0xffff) {
    const loc = eocd - 20;
    if (loc >= 0 && view.getUint32(loc, true) === 0x07064b50) {
      const z64 = Number(view.getBigUint64(loc + 8, true));
      count = Number(view.getBigUint64(z64 + 32, true));
      offset = Number(view.getBigUint64(z64 + 48, true));
    }
  }
  const entries: ZipEntry[] = [];
  let p = offset;
  for (let n = 0; n < count; n++) {
    if (p + 46 > bytes.length || view.getUint32(p, true) !== 0x02014b50) throw new Error("This ZIP file is damaged.");
    const flags = view.getUint16(p + 8, true);
    const method = view.getUint16(p + 10, true);
    let compressedSize = view.getUint32(p + 20, true);
    let size = view.getUint32(p + 24, true);
    const nameLen = view.getUint16(p + 28, true);
    const extraLen = view.getUint16(p + 30, true);
    const commentLen = view.getUint16(p + 32, true);
    const raw = bytes.subarray(p + 46, p + 46 + nameLen);
    // Bit 11 says UTF-8; older tools used the DOS code page, which TextDecoder reads well enough for ASCII.
    const name = decoder.decode(raw);
    // ZIP64 sizes live in the extra field.
    let e = p + 46 + nameLen;
    const end = e + extraLen;
    while (e + 4 <= end) {
      const id = view.getUint16(e, true);
      const len = view.getUint16(e + 2, true);
      if (id === 1) {
        let q = e + 4;
        if (size === 0xffffffff) (size = Number(view.getBigUint64(q, true))), (q += 8);
        if (compressedSize === 0xffffffff) compressedSize = Number(view.getBigUint64(q, true));
      }
      e += 4 + len;
    }
    entries.push({ name, size, compressedSize, method, dir: name.endsWith("/"), encrypted: (flags & 1) === 1 });
    p = end + commentLen;
  }
  return entries;
}

/** Unpack one entry, or all files when `names` is omitted. */
export function extract(bytes: Uint8Array, names?: string[]): Record<string, Uint8Array> {
  const wanted = names ? new Set(names) : null;
  try {
    return unzipSync(bytes, { filter: (f) => !f.name.endsWith("/") && (!wanted || wanted.has(f.name)) });
  } catch (error) {
    const msg = String((error as Error)?.message || error);
    if (/compression/i.test(msg)) throw new Error("This ZIP uses a kind of compression Zipizy can't open yet.");
    throw new Error("This ZIP file is damaged and couldn't be opened.");
  }
}

/** The last part of a path inside a ZIP, safe to use as a download name. */
export function safeName(path: string) {
  const last = path.replace(/\\/g, "/").split("/").filter(Boolean).pop() || "file";
  return last.replace(/[<>:"|?*\u0000-\u001f]/g, "_").replace(/^\.+$/, "file");
}

/** Clean a path for a new ZIP: forward slashes, no leading slash, no "..". */
export function cleanPath(path: string) {
  const parts = path.replace(/\\/g, "/").split("/").filter((p) => p && p !== "." && p !== "..");
  return parts.join("/") || "file";
}

/** Build a ZIP from files with paths. Names that clash get " (2)", " (3)" … */
export function makeZip(files: { path: string; data: Uint8Array; mtime?: number }[], level: 0 | 1 | 6 | 9 = 6): Uint8Array {
  const tree: Zippable = {};
  const used = new Set<string>();
  for (const f of files) {
    let path = cleanPath(f.path);
    if (used.has(path.toLowerCase())) {
      const dot = path.lastIndexOf(".");
      const slash = path.lastIndexOf("/");
      const [stem, ext] = dot > slash + 1 ? [path.slice(0, dot), path.slice(dot)] : [path, ""];
      let n = 2;
      while (used.has(`${stem} (${n})${ext}`.toLowerCase())) n++;
      path = `${stem} (${n})${ext}`;
    }
    used.add(path.toLowerCase());
    // Already-compressed files gain nothing from deflate; store them to save time.
    const stored = /\.(jpe?g|png|gif|webp|heic|avif|mp4|mov|webm|mkv|mp3|m4a|ogg|opus|zip|7z|rar|gz|xz|docx|xlsx|pptx|pdf)$/i.test(path);
    tree[path] = [f.data, { level: stored ? 0 : level, mtime: f.mtime ? new Date(f.mtime) : undefined }];
  }
  return zipSync(tree);
}

export { strFromU8 };
