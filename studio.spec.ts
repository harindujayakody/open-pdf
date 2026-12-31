import { test, expect } from "@playwright/test";
import { PDFDocument } from "@cantoo/pdf-lib";
import { readFile } from "node:fs/promises";

test("editor follows the viewer's current page", async ({ page }) => {
  await page.goto("/");
  await page.locator(".doc").first().click();
  await page.getByLabel("Go to page 2").click();
  await page.getByLabel("Edit PDF", { exact: true }).click();
  await expect(page.locator(".studioBar")).toContainText("2 / 3");
  await expect(page.getByLabel("Key figures")).toBeVisible();
});

test("OpenPDF search, filters, scanner fallback and privacy pages", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("header")).toContainText("OpenPDF");
  await page.locator("nav").getByText("Tools").click();
  await page.getByRole("searchbox").fill("fill");
  await expect(page.locator(".toolGroup button")).toHaveText("Edit PDF");
  await page.getByText("Convert", { exact: true }).first().click();
  await expect(page.getByRole("status")).toContainText("No matching");
  await page.getByLabel("Clear search").click();
  await page.locator(".filters").getByText("All", { exact: true }).click();
  await page.locator(".toolGroup").getByText("Scan document").click();
  await expect(page.getByRole("alert")).toContainText("Android");
  await page.getByLabel("Back", { exact: true }).click();
  await page.getByLabel("Settings", { exact: true }).click();
  for (const [name, id] of [
    ["About OpenPDF", "about"],
    ["Privacy policy", "privacy"],
    ["Data & permissions", "data"],
    ["Terms & support", "terms"],
  ]) {
    await page.locator(".services").getByText(name, { exact: true }).click();
    await expect(
      page.frameLocator("iframe").locator("#" + id),
    ).toBeInViewport();
  }
  await expect(page.locator(".services")).not.toContainText("Crash reports");
});
test("edit an interactive field and reopen the saved form", async ({
  page,
}) => {
  const pdf = await PDFDocument.create();
  const p = pdf.addPage();
  const field = pdf.getForm().createTextField("Customer");
  field.addToPage(p, { x: 50, y: 660, width: 300, height: 28 });
  field.setText("Before");
  pdf.addPage().drawText("Second page");
  await page.goto("/");
  await page
    .locator(".launchpad")
    .getByText("Edit PDF", { exact: true })
    .click();
  await page.locator(".studio input[type=file]").setInputFiles({
    name: "Input.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await pdf.save()),
  });
  await page.getByRole("button", { name: "Customer" }).click();
  await page.locator(".fieldEdit input").fill("After");
  await page.getByText("Done", { exact: true }).click();
  await page.getByText("Next", { exact: true }).click();
  await page.getByLabel("Second page").click();
  await page.locator(".fieldEdit input").fill("Changed");
  await page.getByText("Undo", { exact: true }).click();
  await expect(page.locator(".fieldEdit input")).toHaveValue("Second page");
  await page.getByText("Save copy", { exact: true }).click();
  const download = page.waitForEvent("download");
  await page.getByLabel("Save a copy").click();
  const saved = await PDFDocument.load(
    await readFile(await (await download).path()),
  );
  expect(saved.getForm().getTextField("Customer").getText()).toEqual("After");
  expect(saved.getPageCount()).toBe(2);
});
test("local English OCR on a scanned image and overlay export", async ({
  page,
}) => {
  await page.goto("/");
  const image = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 1000;
    c.height = 700;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 1000, 700);
    ctx.fillStyle = "black";
    ctx.font = "56px Arial";
    ctx.fillText("Invoice number", 100, 180);
    ctx.fillText("Total amount", 100, 300);
    return c.toDataURL();
  });
  const pdf = await PDFDocument.create();
  const png = await pdf.embedPng(image);
  pdf.addPage([1000, 700]).drawImage(png);
  await page
    .locator(".launchpad")
    .getByText("Edit PDF", { exact: true })
    .click();
  await page.locator(".studio input[type=file]").setInputFiles({
    name: "Scan.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await pdf.save()),
  });
  await page
    .getByRole("button", { name: /invoice/i })
    .click({ timeout: 18000 });
  await page.locator(".fieldEdit input").fill("Paid");
  await page.getByText("Save copy", { exact: true }).click();
  await page.getByLabel("Edit PDF", { exact: true }).click();
  await expect(page.getByRole("button", { name: "Paid" })).toBeVisible();
});
test("system camera fallback preserves multiple pages, cancellation and undo", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".scanCard").click();
  await page.getByText("Take photo").waitFor();
  const image = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 800;
    canvas.height = 600;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 800, 600);
    ctx.fillStyle = "black";
    ctx.font = "52px Arial";
    ctx.fillText("Camera scan", 120, 180);
    return canvas.toDataURL("image/jpeg");
  });
  const input = page.locator("[capture]");
  const photo = {
    name: "page.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from(image.split(",")[1], "base64"),
  };
  await input.setInputFiles(photo);
  await input.setInputFiles([]);
  await expect(page.locator(".studio")).toContainText("1 page");
  await input.setInputFiles(photo);
  await page.getByText("Undo", { exact: true }).click();
  await expect(page.locator(".studio")).toContainText("1 page");
  await input.setInputFiles(photo);
  await page.getByText("Edit scan").click();
  await expect(page.getByRole("button", { name: /Camera scan/i })).toBeVisible({
    timeout: 15000,
  });
  await page.getByText("Save copy", { exact: true }).click();
  await expect(page.locator("nav")).toContainText("1 / 2");
});
test("page motion respects reduced motion preferences", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".scanCard")).toHaveCSS(
    "animation-name",
    "card-in",
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".scanCard")).toHaveCSS("animation-name", "none");
  await page.locator("nav").getByText("Tools").click();
  await expect(page.locator("main")).toHaveCSS("animation-name", "none");
});
test("missing OCR language data leaves manual editing and saving available", async ({
  page,
}) => {
  await page.route("**/eng.traineddata", (route) => route.abort());
  await page.goto("/");
  await page.locator(".launchpad").getByText("Edit PDF").click();
  const pdf = await PDFDocument.create();
  pdf.addPage();
  await page
    .locator(".studio input[type=file]")
    .setInputFiles({
      name: "Empty.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from(await pdf.save()),
    });
  await expect(page.getByRole("alert")).toContainText("Could not detect text", {
    timeout: 10000,
  });
  await page.locator(".pageSheet canvas").click();
  await page.locator(".fieldEdit input").fill("Manual");
  await page.getByText("Save copy", { exact: true }).click();
  await expect(page.locator("nav")).toContainText("1 / 1");
});
