import { createHash } from "node:crypto";
import { readdir, readFile, writeFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Files over this size are cached the first time a tool uses them instead of
// on install, so opening the site never downloads tens of megabytes.
const PRECACHE_LIMIT = 3 * 1024 * 1024;
const SKIP = [/^sw\.js$/, /\.map$/, /^og\.png$/];

async function walk(dir, prefix = "") {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const rel = prefix + entry.name;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(full, rel + "/")));
    else out.push({ rel, full });
  }
  return out;
}

/** Writes dist/sw.js with a versioned list of files to keep offline. */
export default function offline() {
  let base = "/";
  return {
    name: "zipizy-offline",
    hooks: {
      "astro:config:done": ({ config }) => {
        base = config.base.endsWith("/") ? config.base : config.base + "/";
      },
      "astro:build:done": async ({ dir }) => {
        const outDir = fileURLToPath(dir);
        const files = await walk(outDir);
        const hash = createHash("sha256");
        const precache = [];
        for (const file of files.sort((a, b) => a.rel.localeCompare(b.rel))) {
          if (SKIP.some((re) => re.test(file.rel))) continue;
          const info = await stat(file.full);
          hash.update(file.rel);
          hash.update(await readFile(file.full));
          // Engine files for PDF rendering and OCR are cached when a tool first uses them.
          if (info.size > PRECACHE_LIMIT || file.rel.startsWith("vendor/")) continue;
          const url = base + file.rel.replace(/(^|\/)index\.html$/, "$1");
          precache.push(url);
        }
        const template = await readFile(
          fileURLToPath(new URL("./sw-template.js", import.meta.url)),
          "utf8",
        );
        const sw = template
          .replace("__VERSION__", hash.digest("hex").slice(0, 12))
          .replace("__BASE__", JSON.stringify(base))
          .replace("__PRECACHE__", JSON.stringify(precache));
        await writeFile(path.join(outDir, "sw.js"), sw);
      },
    },
  };
}
