import { test, expect } from "@playwright/test";
import { PDFDocument } from "@cantoo/pdf-lib";
test("navigation and device appearance", async ({ page }) => {
  await page.goto("/");
  await page.locator("nav").getByText("Files").click();
  await expect(page.getByText("My files")).toBeVisible();
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.getByLabel("Settings").click();
  await page.getByText("System", { exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByText("Light", { exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  for (const width of [320, 768, 1300]) {
    await page.setViewportSize({ width, height: 700 });
    await page.locator("nav").getByText("Home").click();
    expect(
      await page
        .locator("main")
        .evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBe(true);
  }
});
test("drawer drag", async ({ page }) => {
  await page.goto("/");
  await page.waitForTimeout(300);
  await page.locator("ion-menu.hydrated").waitFor({ state: "attached" });
  const session = await page.context().newCDPSession(page);
  for (let x = 4; x < 280; x += 15) {
    await session.send("Input.dispatchTouchEvent", {
      type: x === 4 ? "touchStart" : "touchMove",
      touchPoints: [{ x, y: 345 }],
    });
    await page.waitForTimeout(16);
  }
  await session.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await expect(page.locator("aside")).toBeInViewport({ ratio: 0.8 });
  await page.locator("aside").getByText("Activity").click();
  await expect(page.getByText("Recent activity")).toBeVisible();
});
test("merge locally and preview", async ({ page }) => {
  await page.goto("/");
  await page.locator("main").getByText("Merge PDF").click();
  const doc = await PDFDocument.create();
  doc.addPage();
  const buffer = Buffer.from(await doc.save());
  await page.locator("input[type=file]").setInputFiles(
    ["a.pdf", "b.pdf"].map((name) => ({
      name,
      buffer,
      mimeType: "application/pdf",
    })),
  );
  await page.locator(".primary").last().click();
  await expect(page.locator("nav")).toContainText("1 / 2");
  await page.getByText("Next").click();
  await expect(page.locator("nav")).toContainText("2 / 2");
});

test("saved copies, thumbnails, zoom, share, export and removal", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "canShare", { value: () => true });
    Object.defineProperty(navigator, "share", {
      value: async ({ files }: ShareData) => {
        document.title = files![0].name;
      },
    });
  });
  await page.goto("/");
  await page.locator(".doc").first().click();
  await page.getByLabel("Go to page 2").click();
  await page.getByLabel("Zoom in").click();
  await expect(page.locator("output")).toHaveText("125%");
  await expect(page.locator(".paper canvas")).toHaveJSProperty("width", 442);
  await page.getByLabel("Fit width").click();
  await page.getByLabel("Share PDF").click();
  await expect(page).toHaveTitle("Project Proposal.pdf");
  const download = page.waitForEvent("download");
  await page.getByLabel("Save a copy").click();
  expect((await download).suggestedFilename()).toBe("Project Proposal.pdf");
  await page.reload();
  await page.locator(".doc").first().click();
  await expect(page.locator("nav")).toContainText("2 / 3");
  await page.getByLabel("Back", { exact: true }).click();
  await page.getByLabel("Options for Project Proposal.pdf").click();
  await page.getByLabel("File name").fill("Updated");
  await page.getByText("Rename").click();
  await page.reload();
  await page.getByLabel("Options for Updated.pdf").click();
  await page.getByText("Remove from library").click();
  await page.getByText("Confirm removal").click();
  await expect(page.locator(".shade")).toHaveCount(0);
  await page.reload();
  await expect(page.locator(".doc").first()).toBeVisible();
  await expect(page.getByText("Updated.pdf")).toHaveCount(0);
});
test("drawer header aligns and tap on backdrop dismisses in both themes", async ({
  page,
}) => {
  await page.addInitScript(() => (localStorage.theme = "System"));
  await page.goto("/");
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    await expect(page.locator("html")).toHaveAttribute(
      "data-theme",
      colorScheme,
    );
    const header = await page.locator("header .brand").boundingBox();
    await page.getByLabel("Open menu").click();
    const backdrop = page.locator("ion-menu ion-backdrop");
    await expect(backdrop).toHaveCSS("opacity", "1");
    await expect(backdrop).toHaveCSS("backdrop-filter", "blur(5px)");
    const brand = await page.locator("aside .brand").boundingBox();
    expect(Math.abs(brand!.x - header!.x)).toBeLessThan(1);
    expect(Math.abs(brand!.y - header!.y)).toBeLessThan(1);
    await page.touchscreen.tap(372, 325);
    await expect(page.locator("aside")).not.toBeInViewport();
  }
});
test("clear data can be canceled and only clears OpenPDF documents and history", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.setItem("other-setting", "kept"));
  await page.locator(".doc").first().click();
  await page.getByLabel("Go to page 2").click();
  await page.getByLabel("Back", { exact: true }).click();
  await expect(page.locator(".desk")).toContainText("Page 2");
  await page.getByLabel("Settings", { exact: true }).click();
  await page.getByText("Dark", { exact: true }).click();
  await page.getByText("Clear data", { exact: true }).click();
  await page.getByText("Cancel", { exact: true }).click();
  await expect(page.locator(".settingsPanel")).toContainText("1 document");
  await page.getByText("Clear data", { exact: true }).click();
  await page.getByText("Delete local data", { exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Local data cleared");
  await page.reload();
  await expect(page.locator(".launchpad")).toContainText("Open PDF");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(
    await page.evaluate(() => [
      localStorage.getItem("other-setting"),
      localStorage.activity,
      Object.keys(localStorage).some((k) => k.startsWith("reading:")),
    ]),
  ).toEqual(["kept", "[]", false]);
});
