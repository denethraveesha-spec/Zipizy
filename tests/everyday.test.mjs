import test from "node:test";
import assert from "node:assert/strict";
import { convert, formatNumber, quantities } from "../src/lib/units.ts";
import { difference, addToDate, addWeekdays, parseYMD, formatYMD } from "../src/lib/datecalc.ts";
import { computeTotals, minorDigits, formatMoney } from "../src/lib/invoice.ts";

test("unit conversions", () => {
  assert.equal(formatNumber(convert(1, "length", "mi", "km")), "1.609344");
  assert.equal(formatNumber(convert(100, "temperature", "c", "f")), "212");
  assert.equal(formatNumber(convert(0, "temperature", "k", "c")), "-273.15");
  assert.equal(formatNumber(convert(1, "data", "gib", "mb")), "1073.741824");
  assert.equal(formatNumber(convert(1, "mass", "lb", "g")), "453.59237");
  for (const q of quantities) for (const u of q.units) {
    assert.ok(Math.abs(convert(convert(3.7, q.id, u.id, q.units[0].id), q.id, q.units[0].id, u.id) - 3.7) < 1e-9, q.id + u.id);
  }
});

test("date difference like an age", () => {
  const d = difference(parseYMD("2000-02-29"), parseYMD("2024-02-28"));
  assert.deepEqual([d.years, d.months, d.days], [23, 11, 30]);
  const e = difference(parseYMD("2024-01-31"), parseYMD("2024-03-01"));
  assert.deepEqual([e.years, e.months, e.days, e.totalDays], [0, 1, 1, 30]);
  const n = difference(parseYMD("2024-03-01"), parseYMD("2024-01-01"));
  assert.ok(n.negative);
  assert.equal(n.totalDays, 60);
  const w = difference(parseYMD("2024-12-02"), parseYMD("2024-12-09")); // Mon -> Mon
  assert.equal(w.weekdays, 5);
  assert.equal(difference(parseYMD("2024-12-02"), parseYMD("2024-12-02"), true).totalDays, 1);
});

test("adding to dates", () => {
  assert.equal(formatYMD(addToDate(parseYMD("2024-01-31"), 0, 1, 0)), "2024-02-29");
  assert.equal(formatYMD(addToDate(parseYMD("2024-12-31"), 0, 0, 1)), "2025-01-01");
  assert.equal(formatYMD(addToDate(parseYMD("2024-03-15"), -1, -3, -10)), "2022-12-05");
  assert.equal(formatYMD(addWeekdays(parseYMD("2024-12-06"), 1)), "2024-12-09"); // Fri + 1
  assert.equal(formatYMD(addWeekdays(parseYMD("2024-12-09"), -1)), "2024-12-06");
  assert.throws(() => parseYMD("2023-02-29"));
});

test("invoice totals", () => {
  const t = computeTotals(
    [
      { description: "A", quantity: 3, unitPrice: 19.99 },
      { description: "B", quantity: 1.5, unitPrice: 10 },
    ],
    { taxRate: 8, discountRate: 10, shipping: 5, paid: 20, currency: "USD" },
  );
  assert.equal(t.subtotal, 74.97);
  assert.equal(t.discount, 7.5);
  assert.equal(t.tax, 5.4);
  assert.equal(t.total, 77.87);
  assert.equal(t.balance, 57.87);
  assert.equal(minorDigits("JPY"), 0);
  assert.equal(computeTotals([{ description: "x", quantity: 1, unitPrice: 100.4 }], { taxRate: 0, discountRate: 0, shipping: 0, paid: 0, currency: "JPY" }).total, 100);
  assert.match(formatMoney(5, "EUR", "en"), /€5\.00/);
});
