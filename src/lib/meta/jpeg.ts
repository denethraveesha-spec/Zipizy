/**
 * JPEG EXIF editing with piexifjs. Reading for display is done with exifr in
 * the page; this file writes the common fields and dates, and strips.
 */
// @ts-expect-error piexifjs has no types
import piexif from "piexifjs";
import { binaryString, latin1Bytes } from "./bytes.ts";

export interface JpegField {
  key: string;
  label: string;
  ifd: "0th" | "Exif";
  tag: number;
  kind: "text" | "date";
}

export const jpegFields: JpegField[] = [
  { key: "ImageDescription", label: "Description", ifd: "0th", tag: 270, kind: "text" },
  { key: "Artist", label: "Artist / author", ifd: "0th", tag: 315, kind: "text" },
  { key: "Copyright", label: "Copyright", ifd: "0th", tag: 33432, kind: "text" },
  { key: "Make", label: "Camera make", ifd: "0th", tag: 271, kind: "text" },
  { key: "Model", label: "Camera model", ifd: "0th", tag: 272, kind: "text" },
  { key: "Software", label: "Software", ifd: "0th", tag: 305, kind: "text" },
  { key: "DateTimeOriginal", label: "Date taken", ifd: "Exif", tag: 36867, kind: "date" },
  { key: "DateTimeDigitized", label: "Date digitised", ifd: "Exif", tag: 36868, kind: "date" },
  { key: "DateTime", label: "Date modified (in file)", ifd: "0th", tag: 306, kind: "date" },
];

type ExifObj = Record<string, Record<number, unknown> | null>;

function load(bytes: Uint8Array): ExifObj {
  try {
    return piexif.load(binaryString(bytes));
  } catch {
    return { "0th": {}, Exif: {}, GPS: {}, Interop: {}, "1st": {}, thumbnail: null };
  }
}

function clean(text: string): string {
  // EXIF ASCII fields must be 7-bit; keep what can be stored.
  return text.replace(/[^\x20-\x7e]/g, "?");
}

/** Convert "2024:03:01 09:30:00" to a datetime-local value "2024-03-01T09:30:00". */
export function exifDateToInput(value: string): string {
  const m = /^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})/.exec(value);
  return m ? `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}` : "";
}

export function inputToExifDate(value: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/.exec(value);
  if (!m) throw new Error("Enter a full date and time.");
  return `${m[1]}:${m[2]}:${m[3]} ${m[4]}:${m[5]}:${m[6] ?? "00"}`;
}

export function readJpegFields(bytes: Uint8Array) {
  const exif = load(bytes);
  const values: Record<string, string> = {};
  for (const field of jpegFields) {
    const raw = exif[field.ifd]?.[field.tag];
    if (typeof raw === "string" && raw.trim()) {
      const text = raw.replace(/\0+$/, "").trim();
      values[field.key] = field.kind === "date" ? exifDateToInput(text) : text;
    }
  }
  const gps = exif.GPS ?? {};
  return { values, hasGps: Object.keys(gps).length > 0, hasThumbnail: !!exif.thumbnail };
}

export interface JpegEdit {
  values: Record<string, string>;
  removeGps: boolean;
  removeThumbnail?: boolean;
}

export function editJpeg(bytes: Uint8Array, edit: JpegEdit): Uint8Array {
  const exif = load(bytes);
  for (const ifd of ["0th", "Exif", "GPS", "Interop", "1st"]) exif[ifd] = exif[ifd] ?? {};
  for (const field of jpegFields) {
    if (!(field.key in edit.values)) continue;
    const value = edit.values[field.key].trim();
    const target = exif[field.ifd] as Record<number, unknown>;
    if (!value) delete target[field.tag];
    else target[field.tag] = field.kind === "date" ? inputToExifDate(value) : clean(value);
  }
  if (edit.removeGps) {
    exif.GPS = {};
    delete (exif["0th"] as Record<number, unknown>)[34853];
  }
  if (edit.removeThumbnail) {
    exif.thumbnail = null;
    exif["1st"] = {};
  }
  // piexif refuses some undefined-type tags it cannot re-encode; drop those.
  const exifIfd = exif.Exif as Record<number, unknown>;
  for (const tag of [37500, 37510]) {
    if (exifIfd[tag] !== undefined && typeof exifIfd[tag] !== "string") delete exifIfd[tag];
  }
  let dumped: string;
  try {
    dumped = piexif.dump(exif);
  } catch {
    // Fall back to only the fields we understand.
    const minimal: ExifObj = { "0th": {}, Exif: {}, GPS: edit.removeGps ? {} : exif.GPS, Interop: {}, "1st": {}, thumbnail: null };
    for (const field of jpegFields) {
      const v = (exif[field.ifd] as Record<number, unknown>)[field.tag];
      if (v !== undefined) (minimal[field.ifd] as Record<number, unknown>)[field.tag] = v;
    }
    const orientation = (exif["0th"] as Record<number, unknown>)[274];
    if (orientation !== undefined) (minimal["0th"] as Record<number, unknown>)[274] = orientation;
    dumped = piexif.dump(minimal);
  }
  return latin1Bytes(piexif.insert(dumped, binaryString(bytes)));
}

/**
 * Remove EXIF, XMP, IPTC and comments, keeping the colour profile and the
 * orientation so the photo still looks the same.
 */
export function stripJpeg(bytes: Uint8Array): Uint8Array {
  const orientation = (load(bytes)["0th"] as Record<number, unknown> | null)?.[274];
  const out: Uint8Array[] = [bytes.subarray(0, 2)];
  let offset = 2;
  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) break;
    const marker = bytes[offset + 1];
    if (marker === 0xda) {
      out.push(bytes.subarray(offset));
      offset = bytes.length;
      break;
    }
    const length = (bytes[offset + 2] << 8) | bytes[offset + 3];
    const segment = bytes.subarray(offset, offset + 2 + length);
    const isApp1 = marker === 0xe1; // EXIF and XMP
    const isApp13 = marker === 0xed; // IPTC / Photoshop
    const isComment = marker === 0xfe;
    const isOtherApp = marker >= 0xe3 && marker <= 0xef && marker !== 0xed; // vendor data
    if (!(isApp1 || isApp13 || isComment || isOtherApp)) out.push(segment);
    offset += 2 + length;
  }
  if (offset < bytes.length) out.push(bytes.subarray(offset));
  let total = 0;
  for (const part of out) total += part.length;
  let result: Uint8Array = new Uint8Array(total);
  let p = 0;
  for (const part of out) {
    result.set(part, p);
    p += part.length;
  }
  if (typeof orientation === "number" && orientation !== 1) {
    result = latin1Bytes(
      piexif.insert(piexif.dump({ "0th": { 274: orientation }, Exif: {}, GPS: {}, Interop: {}, "1st": {}, thumbnail: null }), binaryString(result)),
    );
  }
  return result;
}
