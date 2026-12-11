import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { generatePassword, generatePassphrase, parseWordlist, randomInt } from "../src/lib/password.ts";

const words = parseWordlist(readFileSync(new URL("../src/data/eff-large-wordlist.txt", import.meta.url), "utf8"));

test("word list has the full EFF list", () => {
  assert.equal(words.length, 7776);
  assert.equal(new Set(words).size, 7776);
});

test("randomInt stays in range and covers every value", () => {
  const seen = new Set();
  for (let i = 0; i < 2000; i++) {
    const n = randomInt(7);
    assert.ok(n >= 0 && n < 7);
    seen.add(n);
  }
  assert.equal(seen.size, 7);
});

test("password has the length and every chosen group", () => {
  for (let i = 0; i < 200; i++) {
    const { value, bits } = generatePassword({ length: 8, lower: true, upper: true, digits: true, symbols: true, avoidSimilar: true });
    assert.equal(value.length, 8);
    assert.match(value, /[a-z]/);
    assert.match(value, /[A-Z]/);
    assert.match(value, /[0-9]/);
    assert.match(value, /[^A-Za-z0-9]/);
    assert.doesNotMatch(value, /[0Ol1I|]/);
    assert.ok(bits > 40);
  }
});

test("password rejects impossible settings", () => {
  assert.throws(() => generatePassword({ length: 10, lower: false, upper: false, digits: false, symbols: false, avoidSimilar: false }));
  assert.throws(() => generatePassword({ length: 2, lower: true, upper: true, digits: true, symbols: false, avoidSimilar: false }));
});

test("passphrase uses list words and the separator", () => {
  const { value, bits } = generatePassphrase({ words: 6, separator: "-", capitalize: false, addNumber: false }, words);
  const parts = value.split("-");
  assert.equal(parts.length, 6);
  for (const p of parts) assert.ok(words.includes(p), p);
  assert.ok(Math.abs(bits - 6 * Math.log2(7776)) < 1e-9);
  const withNum = generatePassphrase({ words: 4, separator: " ", capitalize: true, addNumber: true }, words);
  assert.match(withNum.value, /\d/);
  assert.match(withNum.value, /^[A-Z]/);
});
