// Test-only module hooks. pdf-lib's ES build imports JSON without the
// attribute Node needs, so tests load its CommonJS build through a small
// ES wrapper that re-exports every name.
import { register } from "node:module";
register(
  "data:text/javascript," +
    encodeURIComponent(`
import { createRequire } from "node:module";
const require = createRequire(${JSON.stringify(import.meta.url)});
const URL_ID = "zipizy-test:pdf-lib";
export async function resolve(specifier, context, next) {
  if (specifier === "@cantoo/pdf-lib") return { url: URL_ID, shortCircuit: true };
  return next(specifier, context);
}
export async function load(url, context, next) {
  if (url !== URL_ID) return next(url, context);
  const path = require.resolve("@cantoo/pdf-lib");
  const names = Object.keys(require(path)).filter((n) => /^[A-Za-z_$][\\w$]*$/.test(n) && n !== "default");
  const source =
    "import { createRequire } from 'node:module';" +
    "const m = createRequire(" + JSON.stringify(${JSON.stringify(import.meta.url)}) + ")(" + JSON.stringify(path) + ");" +
    names.map((n) => "export const " + n + " = m." + n + ";").join("") +
    "export default m;";
  return { format: "module", source, shortCircuit: true };
}`),
);
