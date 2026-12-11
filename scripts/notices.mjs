import fs from "node:fs";
import path from "node:path";
const lock = JSON.parse(fs.readFileSync("package-lock.json", "utf8"));
let output =
  "# Third-party notices\n\nZipizy is MIT-licensed. The components below retain their own licenses. Electron also distributes LICENSE and LICENSES.chromium.html with the desktop runtime.\n";
for (const [folder, metadata] of Object.entries(lock.packages)) {
  if (
    !folder ||
    metadata.dev ||
    !fs.existsSync(path.join(folder, "package.json"))
  )
    continue;
  const pkg = JSON.parse(
    fs.readFileSync(path.join(folder, "package.json"), "utf8"),
  );
  output +=
    "\n## " +
    pkg.name +
    " " +
    pkg.version +
    "\n\nLicense: " +
    (typeof pkg.license === "string" ? pkg.license : "See package license") +
    "\n";
  for (const file of fs
    .readdirSync(folder)
    .filter((name) => /^(licen[sc]e|copying|notice)(\.|$)/i.test(name))) {
    const location = path.join(folder, file);
    if (!fs.statSync(location).isFile()) continue;
    output +=
      "\n### " +
      file +
      "\n\n```text\n" +
      fs.readFileSync(location, "utf8") +
      "\n```\n";
  }
}
// Data files that are not npm packages.
output +=
  "\n## EFF large wordlist (src/data/eff-large-wordlist.txt)\n\nUsed by the password generator for passphrases. Copyright Electronic Frontier Foundation, licensed under the Creative Commons Attribution 3.0 United States license (CC BY 3.0 US): https://creativecommons.org/licenses/by/3.0/us/\n\n## Tesseract English language data (@tesseract.js-data/eng)\n\nTrained data from the Tesseract OCR project, licensed under the Apache License 2.0. Other OCR languages are downloaded on request from the same project's published data.\n";
fs.writeFileSync("THIRD_PARTY_NOTICES.md", output);
console.log("Third-party notices generated.");
