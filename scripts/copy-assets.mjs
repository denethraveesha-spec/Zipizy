// Copies the runtime files that some tools load on demand (PDF rendering
// data, the OCR engine and its English model) into public/vendor so the
// app works offline and never needs a third-party server for them.
import { cp, mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "public", "vendor");

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });

const pdfjs = path.join(root, "node_modules", "pdfjs-dist");
for (const dir of ["cmaps", "standard_fonts", "wasm", "iccs"]) {
  await cp(path.join(pdfjs, dir), path.join(out, "pdfjs", dir), { recursive: true });
}

const tesseract = path.join(root, "node_modules", "tesseract.js");
await mkdir(path.join(out, "tesseract", "core"), { recursive: true });
await cp(path.join(tesseract, "dist", "worker.min.js"), path.join(out, "tesseract", "worker.min.js"));
const core = path.join(root, "node_modules", "tesseract.js-core");
for (const file of ["tesseract-core-lstm.wasm.js", "tesseract-core-simd-lstm.wasm.js", "tesseract-core-relaxedsimd-lstm.wasm.js", "LICENSE"]) {
  await cp(path.join(core, file), path.join(out, "tesseract", "core", file));
}
const eng = path.join(root, "node_modules", "@tesseract.js-data", "eng", "4.0.0_best_int", "eng.traineddata.gz");
await mkdir(path.join(out, "tesseract", "lang"), { recursive: true });
await cp(eng, path.join(out, "tesseract", "lang", "eng.traineddata.gz"));
console.log("Copied tool assets to public/vendor");
