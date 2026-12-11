import test from "node:test";
import assert from "node:assert/strict";
import { targetSize, limitSize, fitRect, searchQuality, layoutCells, collageLayouts } from "../src/lib/imageMath.ts";

test("resize target sizes", () => {
  assert.deepEqual(targetSize({ width: 4000, height: 3000 }, { mode: "percent", percent: 50 }), { width: 2000, height: 1500 });
  assert.deepEqual(targetSize({ width: 4000, height: 3000 }, { mode: "pixels", width: 800, keepAspect: true }), { width: 800, height: 600 });
  assert.deepEqual(targetSize({ width: 4000, height: 3000 }, { mode: "pixels", width: 800, height: 800, keepAspect: true }), { width: 800, height: 600 });
  assert.deepEqual(targetSize({ width: 4000, height: 3000 }, { mode: "pixels", width: 800, height: 800, keepAspect: false }), { width: 800, height: 800 });
  assert.deepEqual(targetSize({ width: 10, height: 10 }, { mode: "percent", percent: 0 }), { width: 1, height: 1 });
  assert.deepEqual(limitSize({ width: 3000, height: 1000 }, 1500), { width: 1500, height: 500 });
  assert.deepEqual(limitSize({ width: 300, height: 100 }, 1500), { width: 300, height: 100 });
});

test("fit rectangles", () => {
  const cover = fitRect({ width: 200, height: 100 }, { width: 100, height: 100 }, "cover");
  assert.deepEqual([cover.sx, cover.sw, cover.sh], [50, 100, 100]);
  const contain = fitRect({ width: 200, height: 100 }, { width: 100, height: 100 }, "contain");
  assert.deepEqual([contain.dy, contain.dh], [25, 50]);
});

test("quality search finds the best fit", async () => {
  const encode = async (q) => Math.round(q * 1000);
  const r = await searchQuality(encode, 500);
  assert.ok(r.fits && r.size <= 500 && r.size > 450, JSON.stringify(r));
  const impossible = await searchQuality(encode, 10);
  assert.equal(impossible.fits, false);
  const easy = await searchQuality(encode, 5000);
  assert.equal(easy.quality, 0.95);
});

test("collage cells fill the canvas with even gaps", () => {
  const cells = layoutCells(collageLayouts["4g"].cells, { width: 1000, height: 1000 }, 20);
  assert.deepEqual(cells[0], { x: 20, y: 20, w: 470, h: 470 });
  assert.deepEqual(cells[3], { x: 510, y: 510, w: 470, h: 470 });
  for (const l of Object.values(collageLayouts)) {
    const area = l.cells.reduce((s, c) => s + c.w * c.h, 0);
    assert.ok(Math.abs(area - 1) < 1e-9, l.name);
  }
});
