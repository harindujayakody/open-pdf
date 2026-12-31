import { test, expect, webkit } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
import { PDFDocument, PDFName } from "@cantoo/pdf-lib";
import { writeFile } from "node:fs/promises";
test("large file reads bounded ranges and keeps thumbnail work bounded", async ({
  page,
}, info) => {
  test.setTimeout(90000);
  const doc = await PDFDocument.create();
  for (let n = 1; n <= 200; n++)
    doc.addPage([600, 800]).drawText("Chapter " + n, { x: 30, y: 500 });
  // Keep a large unused resource in the file to detect accidental full reads.
  const padding = doc.context.stream(new Uint8Array(50 * 1024 * 1024));
  doc.catalog.set(PDFName.of("Padding"), doc.context.register(padding));
  const path = info.outputPath("large.pdf");
  await writeFile(path, await doc.save());
  await page.addInitScript(() => {
    const read = Blob.prototype.arrayBuffer;
    Blob.prototype.arrayBuffer = function () {
      if (this.size > 4 * 1024 * 1024) throw Error("Unexpected full read");
      return read.call(this);
    };
  });
  await page.goto("/");
  await page.locator("input[type=file]").setInputFiles(path);
  await expect(page.locator("nav")).toContainText("1 / 200", {
    timeout: 20000,
  });
  await page.getByLabel("Read page text").click();
  await expect(page.locator("article")).toContainText("Chapter 1");
  for (let i = 0; i < 8; i++)
    await page.getByLabel("Next thumbnail group").click();
  await page.getByLabel("Go to page 200").click();
  await expect(page.locator("article")).toContainText("Chapter 200");
  await expect(page.locator(".rail canvas")).toHaveCount(8);
  await page.getByLabel("Read page text").click();
  await expect
    .poll(() =>
      page
        .locator(".paper canvas")
        .evaluate((c) => (c as HTMLCanvasElement).width),
    )
    .toBeGreaterThan(300);
  await page.getByLabel("Back", { exact: true }).click();
  await expect(page.locator("canvas")).toHaveCount(0);
});
test("accessibility audit, focus containment and invalid file recovery", async ({
  page,
}) => {
  await page.addInitScript(() => (localStorage.theme = "System"));
  await page.goto("/");
  await page.locator(".doc").first().waitFor();
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
    await expect(page.locator("html")).toHaveAttribute("data-theme", scheme);
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect
      .soft(violations.map((v) => [v.id, v.nodes.map((n) => n.target)]))
      .toEqual([]);
  }
  await page.locator("input[type=file]").setInputFiles({
    name: "bad.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("invalid"),
  });
  const modal = page.getByRole("dialog");
  await expect(modal).toContainText("Choose a valid PDF");
  await page.keyboard.press("Tab");
  await expect(modal.locator("button:focus")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(modal).toHaveCount(0);
});
test("WebKit mobile viewer, appearance, local storage and worker", async ({
  baseURL,
}) => {
  const browser = await webkit.launch({ channel: "" });
  try {
    const page = await browser.newPage({
      viewport: { width: 375, height: 812 },
      isMobile: true,
      hasTouch: true,
      colorScheme: "dark",
    });
    await page.addInitScript(() => (localStorage.theme = "System"));
    await page.goto(baseURL!);
    await page.locator(".doc").first().tap();
    await expect(page.locator("nav")).toContainText("1 / 3", {
      timeout: 10000,
    });
    await page.getByLabel("Go to page 2").tap();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(page.locator("nav")).toContainText("2 / 3");
    await page.reload();
    await page.locator(".doc").first().tap();
    await expect(page.locator("nav")).toContainText("2 / 3");
    await page.getByLabel("Organize pages").tap();
    await expect(page.locator(".tile")).toHaveCount(3);
  } finally {
    await browser.close();
  }
});

test("photo-heavy PDF renders distant pages within the canvas budget", async ({
  page,
}, info) => {
  test.setTimeout(90000);
  await page.goto("/");
  const jpeg = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 2048;
    canvas.height = 2600;
    const context = canvas.getContext("2d")!;
    const data = context.createImageData(canvas.width, canvas.height);
    let seed = 123;
    for (let i = 0; i < data.data.length; i += 4) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      data.data[i] = data.data[i + 1] = data.data[i + 2] = seed >>> 24;
      data.data[i + 3] = 255;
    }
    context.putImageData(data, 0, 0);
    return canvas.toDataURL("image/jpeg", 0.82).split(",")[1];
  });
  const scan = Buffer.from(jpeg, "base64");
  const doc = await PDFDocument.create();
  const count = Math.ceil((50 * 1024 * 1024) / scan.length);
  for (let i = 0; i < count; i++) {
    const p = doc.addPage([600, 800]);
    const image = await doc.embedJpg(scan);
    p.drawImage(image, { width: 600, height: 800 });
  }
  const path = info.outputPath("scans.pdf");
  const bytes = await doc.save();
  expect(bytes.length).toBeGreaterThan(50 * 1024 * 1024);
  await writeFile(path, bytes);
  await page.locator("input[type=file]").setInputFiles(path);
  for (const n of [1, count, 1]) {
    await page
      .getByLabel("Go to page " + n, { exact: true })
      .click({ timeout: 20000 });
    const canvas = page.locator(".paper canvas");
    await expect(canvas).toHaveAttribute("aria-label", "PDF page " + n);
    await expect
      .poll(
        () =>
          canvas.evaluate((el) => {
            const c = el as HTMLCanvasElement;
            const sample = c.getContext("2d")!.getImageData(0, 0, 32, 32).data;
            return (
              c.width * c.height <= 6000000 &&
              sample.some((v, i) => i % 4 === 0 && v > 0 && v < 250)
            );
          }),
        { timeout: 20000 },
      )
      .toBe(true);
  }
  await expect(page.getByText("Page unavailable")).toHaveCount(0);
});
