import { test, expect, type Page } from "@playwright/test";
import { PDFDocument } from "@cantoo/pdf-lib";
import { readFile } from "node:fs/promises";
import { unzipSync } from "fflate";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
async function open(page: Page, name: string) {
  await page.goto("/");
  await page.locator("nav").getByText("Tools").click();
  await page.locator("main").getByText(name, { exact: true }).click();
  return page.locator(".convert");
}
async function fixture(page: Page) {
  const [jpg, png] = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 420;
    c.height = 300;
    const ctx = c.getContext("2d")!;
    const data = ctx.createImageData(420, 300);
    for (let i = 0; i < data.data.length; i++)
      data.data[i] = i % 4 === 3 ? 255 : (i * 17 + (i % 113)) % 256;
    ctx.putImageData(data, 0, 0);
    const jpeg = c.toDataURL("image/jpeg", 1);
    c.width = 100;
    c.height = 120;
    ctx.fillStyle = "#6030bb";
    ctx.fillRect(0, 0, 80, 80);
    return [jpeg, c.toDataURL()];
  });
  return [jpg, png].map((url, i) => ({
    name: i ? "purple.png" : "photo.jpg",
    mimeType: i ? "image/png" : "image/jpeg",
    buffer: Buffer.from(url.split(",")[1], "base64"),
  }));
}
async function download(page: Page, label: string) {
  const wait = page.waitForEvent("download");
  await page.getByRole("button", { name: label, exact: true }).click();
  return readFile(await (await wait).path());
}
test("measure and compress a shared JPEG while retaining searchable text", async ({
  page,
}) => {
  const dialog = await open(page, "Size analysis");
  const doc = await PDFDocument.create();
  const image = await doc.embedJpg((await fixture(page))[0].buffer);
  for (let i = 0; i < 2; i++) {
    const p = doc.addPage([600, 800]);
    p.drawImage(image, { x: 40, y: 40, width: 420, height: 300 });
    p.drawText("Searchable heading " + i, { x: 40, y: 500 });
  }
  const buffer = Buffer.from(await doc.save());
  await dialog
    .locator("input[type=file]")
    .setInputFiles({ name: "Search.pdf", mimeType: "application/pdf", buffer });
  await dialog.getByText("Analyze size").click();
  await expect(dialog.locator(".report")).toContainText("2 pages");
  const measured = await dialog
    .locator("progress")
    .evaluateAll((bars) => bars.map((b) => Number(b.getAttribute("value"))));
  expect(measured.reduce((a, b) => a + b)).toEqual(buffer.length);
  expect(measured[0]).toBeGreaterThan(8192);
  await dialog.getByLabel("Close tool").click();
  await page.locator("main").getByText("Compress PDF").click();
  await dialog
    .locator("input[type=file]")
    .setInputFiles({ name: "Search.pdf", mimeType: "application/pdf", buffer });
  await dialog.getByText("Compress", { exact: true }).click();
  await expect(dialog.locator(".ready")).toContainText("Text checked");
  await dialog.getByText("Save to Files and open").click();
  const output = await download(page, "Save a copy");
  expect(output.length).toBeLessThan(buffer.length);
  const task = getDocument({
    data: new Uint8Array(output),
    standardFontDataUrl: process.cwd() + "/public/pdf-assets/standard_fonts/",
  });
  const pdf = await task.promise;
  expect(pdf.numPages).toBe(2);
  for (let i = 0; i < 2; i++) {
    const p = await pdf.getPage(i + 1);
    expect(
      (await p.getTextContent()).items
        .map((t) => ("str" in t ? t.str : ""))
        .join(""),
    ).toBe("Searchable heading " + i);
  }
  await task.destroy();
});
test("mixed images to ordered PDF and JPG, PNG and ZIP downloads", async ({
  page,
}) => {
  const modal = await open(page, "Images to PDF");
  await modal.locator("input[type=file]").setInputFiles(await fixture(page));
  await modal.getByLabel("Move up purple.png").click();
  await modal.getByText("Create PDF").click();
  await modal.getByText("Save to Files and open").click();
  await expect(page.locator("nav")).toContainText("1 / 2");
  const pdf = await PDFDocument.load(await download(page, "Save a copy"));
  expect(pdf.getPages().map((p) => p.getWidth())).toEqual([75, 315]);
  await page.getByLabel("PDF tools", { exact: true }).click();
  const tool = modal.locator("select").first();
  await tool.selectOption({ label: "PDF to PNG" });
  await modal.getByLabel("Pages", { exact: true }).fill("1");
  await modal.getByText("Export pages").click();
  const png = await download(page, "Save PNG");
  expect(png.toString("ascii", 1, 4)).toBe("PNG");
  expect(png.readUInt32BE(16)).toBe(150);
  await tool.selectOption({ label: "PDF to JPG" });
  await modal.getByText("Export pages").click();
  expect((await download(page, "Save JPG")).readUInt16BE()).toBe(0xffd8);
  await modal.getByLabel("Pages", { exact: true }).fill("1-2");
  await modal.getByText("Export pages").click();
  const zip = unzipSync(await download(page, "Save ZIP"));
  expect(Object.keys(zip)).toEqual(["Page-001.jpg", "Page-002.jpg"]);
});
