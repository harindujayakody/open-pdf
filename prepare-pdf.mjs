import { cpSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
for (const folder of ["standard_fonts", "cmaps", "wasm", "iccs", "LICENSE"]) {
  cpSync("node_modules/pdfjs-dist/" + folder, "public/pdf-assets/" + folder, {
    recursive: true,
  });
}

for (const path of [
  "tesseract.js/dist/worker.min.js",
  "tesseract.js-core/tesseract-core-lstm.wasm.js",
]) {
  cpSync("node_modules/" + path, "public/pdf-assets/" + path.split("/").pop());
}
// Android strips .gz from packaged assets. Use the same path on every platform.
const language = "public/pdf-assets/eng.traineddata";
rmSync(language + ".gz", { force: true });
writeFileSync(
  language,
  gunzipSync(
    readFileSync(
      "node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
    ),
  ),
);
cpSync("docs/index.html", "public/info.html");
