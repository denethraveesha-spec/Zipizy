/** Unbiased random password and passphrase generation using Web Crypto. */

const LOWER = "abcdefghijklmnopqrstuvwxyz";
const UPPER = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const DIGITS = "0123456789";
const SYMBOLS = "!@#$%^&*()-_=+[]{};:,.?/~";
const SIMILAR = /[0Ol1I|]/g;

/** Uniform integer in [0, max) using rejection sampling to avoid modulo bias. */
export function randomInt(max: number): number {
  if (!Number.isInteger(max) || max <= 0 || max > 2 ** 32) throw new RangeError("Invalid range");
  const limit = Math.floor(2 ** 32 / max) * max;
  const buf = new Uint32Array(1);
  for (;;) {
    crypto.getRandomValues(buf);
    if (buf[0] < limit) return buf[0] % max;
  }
}

export interface PasswordOptions {
  length: number;
  lower: boolean;
  upper: boolean;
  digits: boolean;
  symbols: boolean;
  avoidSimilar: boolean;
}

export interface Generated {
  value: string;
  bits: number;
}

export function generatePassword(opts: PasswordOptions): Generated {
  const groups = [
    opts.lower && LOWER,
    opts.upper && UPPER,
    opts.digits && DIGITS,
    opts.symbols && SYMBOLS,
  ]
    .filter((g): g is string => Boolean(g))
    .map((g) => (opts.avoidSimilar ? g.replace(SIMILAR, "") : g));
  if (!groups.length) throw new Error("Turn on at least one character group.");
  if (opts.length < groups.length)
    throw new Error("Make the password at least " + groups.length + " characters long.");
  const pool = groups.join("");
  // Retry until every chosen group appears, so site rules are always met.
  // Each attempt is uniformly random, so the result stays unbiased among valid passwords.
  for (;;) {
    let value = "";
    for (let i = 0; i < opts.length; i++) value += pool[randomInt(pool.length)];
    if (groups.every((g) => [...value].some((c) => g.includes(c)))) {
      return { value, bits: opts.length * Math.log2(pool.length) };
    }
  }
}

export function parseWordlist(text: string): string[] {
  return text.split("\n").map((w) => w.trim()).filter(Boolean);
}

export interface PassphraseOptions {
  words: number;
  separator: string;
  capitalize: boolean;
  addNumber: boolean;
}

export function generatePassphrase(opts: PassphraseOptions, list: string[]): Generated {
  if (list.length < 2) throw new Error("The word list is empty.");
  if (opts.words < 1) throw new Error("Use at least one word.");
  const chosen: string[] = [];
  for (let i = 0; i < opts.words; i++) {
    const w = list[randomInt(list.length)];
    chosen.push(opts.capitalize ? w[0].toUpperCase() + w.slice(1) : w);
  }
  let bits = opts.words * Math.log2(list.length);
  if (opts.addNumber) {
    const at = randomInt(chosen.length);
    chosen[at] += String(randomInt(10));
    bits += Math.log2(10) + Math.log2(chosen.length);
  }
  return { value: chosen.join(opts.separator), bits };
}
