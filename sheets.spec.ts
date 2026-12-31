import { test, expect } from "@playwright/test";

async function drag(
  page: import("@playwright/test").Page,
  handle: import("@playwright/test").Locator,
  dy: number,
) {
  const box = await handle.boundingBox();
  if (!box) throw new Error("Sheet handle is not visible");
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + dy, { steps: 8 });
  await page.mouse.up();
}

test("tool sheets expand, collapse, dismiss and retain their state", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("main").getByText("Merge PDF", { exact: true }).click();
  const sheet = page.locator("dialog.shade section");
  const handle = sheet.getByLabel("Drag sheet or close");
  await drag(page, handle, -100);
  await expect(sheet).toHaveClass(/sheetExpanded/);
  await expect(sheet).toContainText("Add PDF");
  await drag(page, handle, 100);
  await expect(sheet).not.toHaveClass(/sheetExpanded/);
  await drag(page, handle, 100);
  await expect(page.locator("dialog.shade")).toHaveCount(0);
  await page.locator("main").getByText("Compress", { exact: true }).click();
  const convert = page.locator("dialog.convert");
  await expect(convert).toBeVisible();
  await page.waitForTimeout(350); // Allow the opening animation to settle.
  await drag(page, convert.getByLabel("Drag sheet or close"), 100);
  await expect(convert).toHaveCount(0);
});

test("drag dismissal continues from the released position", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("main").getByText("Merge PDF", { exact: true }).click();
  const sheet = page.locator("dialog.shade section");
  await page.evaluate(() => {
    const sheet = document.querySelector<HTMLElement>("dialog.shade section")!;
    const animate = sheet.animate.bind(sheet);
    (window as any).sheetExit = null;
    sheet.animate = (frames, options) => {
      (window as any).sheetExit = {
        rendered: getComputedStyle(sheet).transform,
        first: Array.isArray(frames) ? frames[0].transform : null,
      };
      return animate(frames, options);
    };
  });
  await drag(page, sheet.getByLabel("Drag sheet or close"), 110);
  const exit = await page.evaluate(() => (window as any).sheetExit);
  expect(
    await page.evaluate((matrix) => new DOMMatrix(matrix).m42, exit.first),
  ).toBeGreaterThan(60);
  await expect(page.locator("dialog.shade")).toHaveCount(0);
});

test("conversion backdrop dismisses without treating sheet padding as backdrop", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("main").getByText("Compress", { exact: true }).click();
  const dialog = page.locator("dialog.convert");
  await expect(dialog).toBeVisible();
  const box = await dialog.boundingBox();
  if (!box) throw new Error("Conversion sheet is not visible");
  await page.mouse.click(box.x + 2, box.y + box.height - 3);
  await expect(dialog).toBeVisible();
  await page.mouse.click(5, 100);
  await expect(dialog).toHaveCount(0);
});
