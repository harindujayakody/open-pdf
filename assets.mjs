// Generate splash bitmaps from the supplied brand masters. Launcher resources
// are maintained separately from the brand kit's Android and iOS icons.
import fs from "node:fs";
import { chromium } from "playwright";
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage();
const masters = Object.fromEntries(["light", "dark"].map(mode => [
  mode, fs.readFileSync(`assets/brand/splash/openpdf-splash-${mode}.svg`, "utf8")
]));
async function render(path, mode) {
  const old = fs.readFileSync(path);
  const width = old.readUInt32BE(16), height = old.readUInt32BE(20);
  const bytes = await page.evaluate(async ({svg, width, height}) => {
    const img = new Image();
    img.src = "data:image/svg+xml," + encodeURIComponent(svg);
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext("2d");
    // Cover retains the artwork's proportions, including in landscape.
    const scale = Math.max(width / img.width, height / img.height);
    ctx.drawImage(img, (width-img.width*scale)/2, (height-img.height*scale)/2, img.width*scale, img.height*scale);
    return canvas.toDataURL("image/png").split(",")[1];
  }, {svg: masters[mode], width, height});
  fs.writeFileSync(path, Buffer.from(bytes, "base64"));
}
for (const root of ["android/app/src/main/res", "ios/App/App/Assets.xcassets/Splash.imageset"]) {
  for (const path of fs.readdirSync(root, {recursive:true})) {
    if (typeof path !== "string" || !path.endsWith(".png") || !path.includes("splash")) continue;
    await render(root + "/" + path, /night|dark/i.test(path) ? "dark" : "light");
  }
}
await browser.close();
