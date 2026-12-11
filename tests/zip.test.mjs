import { test } from "node:test";
import assert from "node:assert/strict";
import { zipSync, strToU8 } from "fflate";
import { listZip, extract, makeZip, safeName, cleanPath } from "../src/lib/zipTools.ts";

test("makeZip, listZip and extract round-trip with folders and clashes", () => {
  const zip = makeZip([
    { path: "notes/a.txt", data: strToU8("hello hello hello hello") },
    { path: "notes/a.txt", data: strToU8("second") },
    { path: "/../photo.jpg", data: new Uint8Array([1, 2, 3]) },
  ]);
  const list = listZip(zip);
  assert.deepEqual(list.map((e) => e.name), ["notes/a.txt", "notes/a (2).txt", "photo.jpg"]);
  assert.equal(list[0].size, 23);
  assert.equal(list[2].method, 0);
  assert.ok(list.every((e) => !e.encrypted && !e.dir));
  const one = extract(zip, ["notes/a (2).txt"]);
  assert.deepEqual(Object.keys(one), ["notes/a (2).txt"]);
  assert.equal(new TextDecoder().decode(one["notes/a (2).txt"]), "second");
  assert.equal(Object.keys(extract(zip)).length, 3);
});

test("listZip sees folders and the encryption flag", () => {
  const zip = zipSync({ "dir/": [new Uint8Array(0), {}], "dir/x.txt": strToU8("x") });
  const list = listZip(zip);
  assert.equal(list[0].dir, true);
  // Flip the "encrypted" bit of the second central directory record.
  const copy = zip.slice();
  const view = new DataView(copy.buffer);
  let found = 0;
  for (let i = 0; i < copy.length - 4; i++) if (view.getUint32(i, true) === 0x02014b50 && ++found === 2) view.setUint16(i + 8, view.getUint16(i + 8, true) | 1, true);
  assert.equal(listZip(copy)[1].encrypted, true);
});

test("listZip rejects files that aren't ZIPs", () => {
  assert.throws(() => listZip(strToU8("not a zip at all, sorry".repeat(3))), /isn't a ZIP/);
});

test("safeName and cleanPath strip paths that could escape", () => {
  assert.equal(safeName("../../etc/passwd"), "passwd");
  assert.equal(safeName("a\\b\\c:d.txt"), "c_d.txt");
  assert.equal(safeName("folder/"), "folder");
  assert.equal(cleanPath("/../x/./y.txt"), "x/y.txt");
});
