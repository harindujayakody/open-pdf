import { cpSync } from "node:fs";
for (const folder of ["standard_fonts", "cmaps", "wasm", "iccs", "LICENSE"]) {
  cpSync("node_modules/pdfjs-dist/" + folder, "public/pdf-assets/" + folder, {
    recursive: true,
  });
}

for (const path of [
  "tesseract.js/dist/worker.min.js",
  "tesseract.js-core/tesseract-core-lstm.wasm.js",
  "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
]) {
  cpSync("node_modules/" + path, "public/pdf-assets/" + path.split("/").pop());
}
cpSync("docs/index.html", "public/info.html");
