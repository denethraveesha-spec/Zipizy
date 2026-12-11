import test from "node:test";
import assert from "node:assert/strict";
import { homography, apply, flatSize, warp, whitenPaper } from "../src/lib/perspective.ts";

test("homography maps corners exactly", () => {
  const src = [{ x: 10, y: 20 }, { x: 300, y: 5 }, { x: 320, y: 400 }, { x: 0, y: 380 }];
  const dst = [{ x: 0, y: 0 }, { x: 200, y: 0 }, { x: 200, y: 300 }, { x: 0, y: 300 }];
  const h = homography(src, dst);
  src.forEach((p, i) => {
    const q = apply(h, p);
    assert.ok(Math.abs(q.x - dst[i].x) < 1e-6 && Math.abs(q.y - dst[i].y) < 1e-6);
  });
  assert.throws(() => homography([src[0], src[0], src[0], src[0]], dst), /page shape/);
});

test("warp of the full image keeps pixels; sizes are sensible", () => {
  const w = 4, h = 3;
  const data = new Uint8ClampedArray(w * h * 4).map((_, i) => (i * 7) % 256);
  const out = warp({ data, width: w, height: h }, [{ x: 0, y: 0 }, { x: w, y: 0 }, { x: w, y: h }, { x: 0, y: h }], w, h);
  assert.deepEqual([...out], [...data]);
  assert.deepEqual(flatSize([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 50 }, { x: 0, y: 50 }]), { width: 100, height: 50 });
  assert.deepEqual(flatSize([{ x: 0, y: 0 }, { x: 4800, y: 0 }, { x: 4800, y: 2400 }, { x: 0, y: 2400 }]), { width: 2400, height: 1200 });
});

test("whitening turns paper white and ink dark", () => {
  const px = new Uint8ClampedArray([180, 180, 170, 255, 40, 40, 40, 255]);
  const bg = new Uint8ClampedArray([180, 180, 170, 255, 180, 180, 170, 255]);
  whitenPaper(px, bg, "bw");
  assert.deepEqual([...px], [255, 255, 255, 255, 0, 0, 0, 255]);
});
