import fs from "node:fs";
import { chromium } from "playwright";
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage();
const svg = fs.readFileSync("public/mark.svg", "utf8");
async function draw(path, width, height, size, color) {
  const data = await page.evaluate(
    async ({ svg, width, height, size, color }) => {
      const img = new Image();
      img.src = "data:image/svg+xml," + encodeURIComponent(svg);
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (color) {
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, width, height);
      }
      ctx.drawImage(img, (width - size) / 2, (height - size) / 2, size, size);
      return canvas.toDataURL().split(",")[1];
    },
    { svg, width, height, size, color },
  );
  fs.writeFileSync(path, Buffer.from(data, "base64"));
}
const ios = "ios/App/App/Assets.xcassets/";
await draw(
  ios + "AppIcon.appiconset/AppIcon-512@2x.png",
  1024,
  1024,
  1024,
  "#2962ff",
);
const dir = ios + "Splash.imageset/";
const json = JSON.parse(fs.readFileSync(dir + "Contents.json"));
json.images = json.images.filter((i) => !i.appearances);
for (const item of [...json.images]) {
  const scale = parseInt(item.scale);
  await draw(dir + item.filename, 2732, 2732, 86 * scale, "#ffffff");
  await draw(dir + "dark-" + item.filename, 2732, 2732, 86 * scale, "#111318");
  json.images.push({
    ...item,
    filename: "dark-" + item.filename,
    appearances: [{ appearance: "luminosity", value: "dark" }],
  });
}
fs.writeFileSync(dir + "Contents.json", JSON.stringify(json, null, 2));
const res = "android/app/src/main/res/";
for (const path of fs
  .readdirSync(res, { recursive: true })
  .filter((p) => p.endsWith(".png") && !p.includes("night"))) {
  const bytes = fs.readFileSync(res + path);
  const w = bytes.readUInt32BE(16),
    h = bytes.readUInt32BE(20);
  if (path.includes("splash")) {
    const night = path.replace(/(drawable(?:-land|-port)?)/, "$1-night");
    fs.mkdirSync(res + night.slice(0, -11), { recursive: true });
    await draw(res + path, w, h, Math.min(w, h) * 0.22, "#ffffff");
    await draw(res + night, w, h, Math.min(w, h) * 0.22, "#111318");
  } else if (path.includes("ic_launcher"))
    await draw(res + path, w, h, path.includes("foreground") ? w * 0.6 : w);
}
await browser.close();

