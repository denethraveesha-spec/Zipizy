import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { zipSync, strToU8, unzipSync, strFromU8 } from "fflate";
import { PDFDocument } from "@cantoo/pdf-lib";
import exifr from "exifr";
import { detectKind, crc32 } from "../src/lib/meta/bytes.ts";
import { readPngChunks, readPngText, editPng, stripPng, readPngTime } from "../src/lib/meta/png.ts";
import { webpInfo, stripWebp } from "../src/lib/meta/webp.ts";
import { readOffice, writeOffice, stripOffice, readTag, writeTag } from "../src/lib/meta/office.ts";
import { readJpegFields, editJpeg, stripJpeg, inputToExifDate, exifDateToInput } from "../src/lib/meta/jpeg.ts";
import { readPdfInfo, writePdfInfo, stripPdf } from "../src/lib/meta/pdf.ts";

const fixture = async (name) => new Uint8Array(await readFile(new URL("./fixtures/" + name, import.meta.url)));

test("crc32 matches the known value", () => {
  assert.equal(crc32(strToU8("123456789")), 0xcbf43926);
});

test("detects formats from bytes", async () => {
  assert.equal(detectKind(await fixture("photo.jpg")), "jpeg");
  assert.equal(detectKind(await fixture("image.png")), "png");
  assert.equal(detectKind(await fixture("image.webp")), "webp");
  assert.equal(detectKind(strToU8("%PDF-1.7")), "pdf");
  assert.equal(detectKind(new Uint8Array([0x50, 0x4b, 3, 4]), "a.xlsx"), "office");
  assert.equal(detectKind(new Uint8Array([1, 2, 3]), "a.txt"), "unknown");
});

test("PNG text can be read, replaced and stripped", async () => {
  const png = await fixture("image.png");
  const text = readPngText(readPngChunks(png));
  assert.deepEqual(text.find((t) => t.keyword === "Author")?.value, "Jane");
  assert.equal(text.find((t) => t.keyword === "Title")?.value, "Ünïcode");
  const edited = editPng(png, { text: [{ keyword: "Author", value: "Sam" }], time: new Date("2021-02-03T04:05:06Z"), keepExif: false });
  const chunks = readPngChunks(edited);
  assert.deepEqual(readPngText(chunks).map((t) => [t.keyword, t.value]), [["Author", "Sam"]]);
  assert.equal(readPngTime(chunks), "2021-02-03T04:05:06Z");
  const stripped = readPngChunks(stripPng(png));
  assert.equal(readPngText(stripped).length, 0);
  assert.ok(stripped.some((c) => c.type === "IDAT"));
  assert.equal(stripped.at(-1).type, "IEND");
});

test("WebP EXIF and XMP are removed", async () => {
  const webp = await fixture("image.webp");
  const before = webpInfo(webp);
  assert.ok(before.hasExif && before.hasXmp);
  const after = webpInfo(stripWebp(webp));
  assert.ok(!after.hasExif && !after.hasXmp);
});

test("JPEG fields and dates can be edited, GPS removed", async () => {
  const jpg = await fixture("photo.jpg");
  const read = readJpegFields(jpg);
  assert.equal(read.values.Make, "TestCam");
  assert.equal(read.values.DateTimeOriginal, "2019-05-06T07:08:09");
  assert.ok(read.hasGps);
  const edited = editJpeg(jpg, { values: { Artist: "Sam", DateTimeOriginal: "2001-02-03T04:05", Make: "" }, removeGps: true });
  const again = readJpegFields(edited);
  assert.equal(again.values.Artist, "Sam");
  assert.equal(again.values.DateTimeOriginal, "2001-02-03T04:05:00");
  assert.equal(again.values.Make, undefined);
  assert.ok(!again.hasGps);
  const parsed = await exifr.parse(Buffer.from(edited));
  assert.equal(parsed.Artist, "Sam");
});

test("JPEG strip removes EXIF but keeps orientation and the image", async () => {
  const jpg = await fixture("photo.jpg");
  const stripped = stripJpeg(jpg);
  const parsed = (await exifr.parse(Buffer.from(stripped), { translateValues: false })) || {};
  assert.equal(parsed.Make, undefined);
  assert.equal(parsed.Orientation, 6);
  assert.ok(stripped.length < jpg.length);
  assert.equal(stripped.at(-2), 0xff);
  assert.equal(stripped.at(-1), 0xd9);
});

test("EXIF date conversions", () => {
  assert.equal(inputToExifDate("2024-03-01T09:30"), "2024:03:01 09:30:00");
  assert.equal(exifDateToInput("2024:03:01 09:30:15"), "2024-03-01T09:30:15");
  assert.throws(() => inputToExifDate(""));
});

function makeDocx(core) {
  const files = {
    "[Content_Types].xml": strToU8('<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/></Types>'),
    "_rels/.rels": strToU8('<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'),
    "word/document.xml": strToU8("<w:document/>"),
    "docProps/app.xml": strToU8('<?xml version="1.0"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Microsoft Office Word</Application><Company>Acme &amp; Co</Company><TotalTime>42</TotalTime></Properties>'),
  };
  if (core) files["docProps/core.xml"] = strToU8(core);
  return zipSync(files);
}

const CORE = '<?xml version="1.0"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>Old &lt;title&gt;</dc:title><dc:creator>Jane</dc:creator><cp:lastModifiedBy>Jane</cp:lastModifiedBy><dcterms:created xsi:type="dcterms:W3CDTF">2020-01-01T00:00:00Z</dcterms:created><cp:keywords/></cp:coreProperties>';

test("Office properties are read, edited and stripped", () => {
  const doc = readOffice(makeDocx(CORE));
  assert.equal(doc.kind, "Word");
  assert.equal(doc.values.title, "Old <title>");
  assert.equal(doc.values.company, "Acme & Co");
  assert.equal(doc.values.keywords, "");
  const out = writeOffice(doc, { title: "New & shiny", creator: "", modified: "2024-05-06T07:08:09Z", company: "Zed" });
  const again = readOffice(out);
  assert.equal(again.values.title, "New & shiny");
  assert.equal(again.values.creator, undefined);
  assert.equal(again.values.modified, "2024-05-06T07:08:09Z");
  assert.equal(again.values.created, "2020-01-01T00:00:00Z");
  assert.equal(again.values.lastModifiedBy, "Jane");
  assert.equal(again.values.company, "Zed");
  assert.match(strFromU8(again.files["docProps/core.xml"]), /<dcterms:modified xsi:type="dcterms:W3CDTF">/);
  assert.ok(again.files["word/document.xml"]);
  const stripped = readOffice(stripOffice(again));
  assert.deepEqual(
    Object.entries(stripped.values).filter(([, v]) => v),
    [],
  );
});

test("Office file without core.xml gets one when needed", () => {
  const doc = readOffice(makeDocx(null));
  assert.equal(doc.hasCore, false);
  const out = readOffice(writeOffice(doc, { title: "Hello" }));
  assert.equal(out.values.title, "Hello");
  assert.match(strFromU8(out.files["[Content_Types].xml"]), /core-properties\+xml/);
  assert.match(strFromU8(out.files["_rels/.rels"]), /docProps\/core.xml/);
});

test("Office reader rejects non-Office ZIPs", () => {
  assert.throws(() => readOffice(zipSync({ "a.txt": strToU8("hi") })), /not a Word/);
});

test("readTag and writeTag handle self-closing and missing elements", () => {
  assert.equal(readTag("<r><a/></r>", "a"), "");
  assert.equal(readTag("<r></r>", "a"), undefined);
  assert.equal(writeTag("<r><a/></r>", "a", "x", "text"), "<r><a>x</a></r>");
  assert.equal(writeTag("<r><a>y</a></r>", "a", "", "text"), "<r></r>");
});

test("PDF info is read, edited with dates and stripped", async () => {
  const src = await PDFDocument.create();
  src.addPage();
  src.setTitle("Report");
  src.setAuthor("Jane");
  src.setCreationDate(new Date("2020-01-01T00:00:00Z"));
  const bytes = await src.save();
  const info = await readPdfInfo(bytes);
  assert.equal(info.title, "Report");
  assert.equal(info.pages, 1);
  const edited = await writePdfInfo(bytes, {
    title: "Final",
    author: "",
    subject: "S",
    keywords: "a, b",
    creator: "Me",
    producer: "Zipizy",
    created: new Date("2010-05-06T07:08:09Z"),
    modified: new Date("2011-05-06T07:08:09Z"),
    removeXmp: false,
  });
  const again = await readPdfInfo(edited);
  assert.equal(again.title, "Final");
  assert.equal(again.author, "");
  assert.equal(again.producer, "Zipizy");
  assert.equal(again.created.toISOString(), "2010-05-06T07:08:09.000Z");
  assert.equal(again.modified.toISOString(), "2011-05-06T07:08:09.000Z");
  const stripped = await readPdfInfo(await stripPdf(edited));
  assert.equal(stripped.title, "");
  assert.equal(stripped.producer, "");
  assert.equal(stripped.created, null);
});

import { toLocalInput, fromLocalInput, officeToInput, inputToOffice } from "../src/lib/meta/dates.ts";
test("local date input conversions round-trip", () => {
  const d = new Date("2024-03-01T09:30:15Z");
  assert.equal(fromLocalInput(toLocalInput(d)).getTime(), d.getTime());
  assert.equal(inputToOffice(officeToInput("2024-03-01T09:30:15Z")), "2024-03-01T09:30:15Z");
  assert.equal(toLocalInput(null), "");
  assert.equal(fromLocalInput(""), null);
  assert.throws(() => fromLocalInput("nope"));
});
