import test from "node:test";
import assert from "node:assert/strict";
import { parseTime, formatTime, frameTimes, bitrateFor } from "../src/lib/timecode.ts";

test("time parsing and formatting", () => {
  assert.equal(parseTime("75"), 75);
  assert.equal(parseTime("1:15.5"), 75.5);
  assert.equal(parseTime("1:02:03"), 3723);
  assert.equal(parseTime("0,5"), 0.5);
  assert.ok(Number.isNaN(parseTime("1:75")));
  assert.ok(Number.isNaN(parseTime("abc")));
  assert.equal(formatTime(75.54), "1:15.5");
  assert.equal(formatTime(3723), "1:02:03.0");
  assert.equal(formatTime(59.96), "1:00.0");
  assert.equal(formatTime(-3), "0:00.0");
});

test("gif frames and bitrates", () => {
  const f = frameTimes(2, 3, 10);
  assert.equal(f.times.length, 10);
  assert.equal(f.delay, 100);
  assert.ok(Math.abs(f.times[0] - 2.05) < 1e-9);
  assert.throws(() => frameTimes(3, 3, 10), /after the start/);
  assert.equal(bitrateFor(10e6, 0), 1_000_000);
  assert.ok(Math.abs(bitrateFor(10_000_000, 80) - (10_000_000 * 8 * 0.95 / 80 - 96_000)) < 1);
  assert.equal(bitrateFor(1000, 100), 150_000);
});
