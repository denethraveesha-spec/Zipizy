import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { PDFDocument, degrees } from "@cantoo/pdf-lib";
import { unlockPdf, isEncrypted, organizePdf, placeOnPage, addPageNumbers, pageLabel, stampImage, parsePageRange, imagesToPdf, placeImageAt, repackPdf } from "../src/lib/pdfOps.ts";

const PNG_1PX = Uint8Array.from(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64"));
const JPEG_1PX = Uint8Array.from(Buffer.from("/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=", "base64"));

async function sample(pages = 3, text = "Page") {
  const doc = await PDFDocument.create();
  for (let i = 1; i <= pages; i++) doc.addPage([600, 800]).drawText(`${text} ${i}`, { x: 50, y: 700 });
  return doc.save();
}
const textOf = (bytes) => {
  writeFileSync("/tmp/zipizy-test.pdf", bytes);
  try { return execFileSync("pdftotext", ["-layout", "/tmp/zipizy-test.pdf", "-"]).toString(); } catch { return null; }
};

test("unlock removes the password with user or owner password", async () => {
  const doc = await PDFDocument.load(await sample(1, "Secret"));
  doc.encrypt({ algorithm: "AES-256", userPassword: "user", ownerPassword: "owner", permissions: {} });
  const locked = await doc.save();
  assert.equal(await isEncrypted(locked), true);
  await assert.rejects(unlockPdf(locked, "nope"), /not right/);
  for (const pw of ["user", "owner"]) {
    const open = await unlockPdf(locked, pw);
    assert.equal(await isEncrypted(open), false);
    const again = await PDFDocument.load(open);
    assert.equal(again.getPageCount(), 1);
    const text = textOf(open);
    if (text !== null) assert.match(text, /Secret 1/);
  }
});

test("organize reorders, rotates and drops pages", async () => {
  const out = await organizePdf(await sample(3), [{ index: 2, rotate: 90 }, { index: 0, rotate: 0 }]);
  const doc = await PDFDocument.load(out);
  assert.equal(doc.getPageCount(), 2);
  assert.equal(doc.getPage(0).getRotation().angle, 90);
  const text = textOf(out);
  if (text !== null) assert.ok(text.indexOf("Page 3") < text.indexOf("Page 1"));
  await assert.rejects(organizePdf(await sample(1), []), /at least one/);
});

test("placement respects page rotation", () => {
  const page = { width: 600, height: 800, rotation: 0 };
  assert.deepEqual(placeOnPage(page, "bc", { width: 100, height: 10 }, 20), { x: 250, y: 20, rotate: 0 });
  assert.deepEqual(placeOnPage(page, "tr", { width: 100, height: 10 }, 20), { x: 480, y: 770, rotate: 0 });
  // Rotated 90: shown as 800 wide, 600 tall. Bottom-left shown corner is the PDF's top-left... mapped back.
  const r90 = placeOnPage({ ...page, rotation: 90 }, "bl", { width: 100, height: 10 }, 20);
  assert.deepEqual(r90, { x: 580, y: 20, rotate: 90 });
  const r180 = placeOnPage({ ...page, rotation: 180 }, "bl", { width: 100, height: 10 }, 20);
  assert.deepEqual(r180, { x: 580, y: 780, rotate: 180 });
  const r270 = placeOnPage({ ...page, rotation: 270 }, "bl", { width: 100, height: 10 }, 20);
  assert.deepEqual(r270, { x: 20, y: 780, rotate: 270 });
  assert.deepEqual(placeOnPage({ ...page, x: 10, y: 5 }, "bl", { width: 1, height: 1 }, 0), { x: 10, y: 5, rotate: 0 });
});

test("page numbers are written, with skip-first and totals", async () => {
  assert.equal(pageLabel("Page {n} of {total}", 2, 9), "Page 2 of 9");
  const out = await addPageNumbers(await sample(3, "Body"), { position: "bc", format: "Page {n} of {total}", start: 1, fontSize: 10, margin: 24, skipFirst: true });
  const text = textOf(out);
  if (text !== null) {
    assert.match(text, /Page 1 of 2/);
    assert.match(text, /Page 2 of 2/);
    assert.doesNotMatch(text, /Page 3 of/);
  }
  let called = 0;
  await addPageNumbers(await sample(1), { position: "br", format: "ページ {n}", start: 1, fontSize: 10, margin: 20, skipFirst: false, fallbackImage: async () => (called++, { png: PNG_1PX, width: 1, height: 1 }) });
  assert.equal(called, 1);
});

test("stamping images and placing signatures keeps pages", async () => {
  const doc = await PDFDocument.load(await sample(2));
  doc.getPage(1).setRotation(degrees(90));
  const src = await doc.save();
  const a = await stampImage(src, { png: PNG_1PX, widthShare: 0.5, opacity: 0.3, position: "cc", margin: 0, angle: 45 });
  assert.equal((await PDFDocument.load(a)).getPageCount(), 2);
  const b = await placeImageAt(src, PNG_1PX, [{ page: 2, left: 0.6, top: 0.8, width: 0.2 }]);
  assert.equal((await PDFDocument.load(b)).getPageCount(), 2);
  assert.ok((await repackPdf(src)).length > 0);
});

test("page ranges", () => {
  assert.deepEqual(parsePageRange("", 3), [1, 2, 3]);
  assert.deepEqual(parsePageRange("1-2, 5, 7-", 8), [1, 2, 5, 7, 8]);
  assert.deepEqual(parsePageRange("3 1", 5), [1, 3]);
  assert.throws(() => parsePageRange("4-2", 5), /backwards/);
  assert.throws(() => parsePageRange("x", 5), /not a page/);
  assert.throws(() => parsePageRange("9", 5), /not in this file/);
});

test("images become pages at the given size", async () => {
  const out = await imagesToPdf([{ jpeg: JPEG_1PX, width: 595, height: 842 }]);
  const doc = await PDFDocument.load(out);
  assert.deepEqual(doc.getPage(0).getSize(), { width: 595, height: 842 });
});
