import { test, expect } from "@playwright/test";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
test("organize, undo and verify saved pages", async ({ page }) => {
  await page.goto("/");
  await page.locator(".doc").first().click();
  await page.getByLabel("Organize pages").click();
  const modal = page.getByRole("dialog");
  const button = (name: string) =>
    modal.getByRole("button", { name, exact: true });
  const pick = (i: number) => button("Select original page " + i).click();
  const save = async (action: string) => {
    await button(action).click();
    await button("Save to Files").click();
    await expect(modal.locator(".orgNotice")).toContainText("Saved");
  };
  await button("Move original page 1").dragTo(button("Move original page 2"), {
    steps: 12,
  });
  await expect(modal.locator(".position small").first()).toHaveText("From 2");
  await page.waitForTimeout(250);
  await pick(2);
  await pick(3);
  await button("Delete").click();
  await expect(modal.locator(".tile")).toHaveCount(1);
  await button("Undo").click();
  await expect(modal.locator(".chosen")).toHaveCount(2);
  await button("Rotate").click();
  await button("Crop").click();
  await modal.getByRole("slider", { name: /Top/ }).fill("5");
  await button("Apply crop").click();
  await save("Extract");
  await save("Split");
  await save("Save copy");
  await button("Close organizer").click();
  await page.getByLabel("Back", { exact: true }).click();
  await page.locator("nav").getByText("Files").click();
  await expect(page.locator(".doc").filter({ hasText: "Part 2" })).toHaveCount(
    1,
  );
  const results = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const req = indexedDB.open("folio");
      req.onsuccess = () => resolve(req.result);
    });
    const files = await new Promise<File[]>((resolve) => {
      const req = db.transaction("files").objectStore("files").getAll();
      req.onsuccess = () => resolve(req.result);
    });
    return Promise.all(
      files.map(async (f) => ({
        name: f.name,
        bytes: Array.from(new Uint8Array(await f.arrayBuffer())),
      })),
    );
  });
  for (const [suffix, order] of [
    ["", [1, 2, 3]],
    [" - Edited", [2, 1, 3]],
    [" - Extract", [2, 3]],
    [" - Part 1", [2]],
    [" - Part 2", [1, 3]],
  ] as const) {
    const file = results.find(
      (f) => f.name === "Project Proposal" + suffix + ".pdf",
    )!;
    const task = getDocument({
      data: Uint8Array.from(file.bytes),
      standardFontDataUrl: process.cwd() + "/public/pdf-assets/standard_fonts/",
    });
    const pdf = await task.promise;
    expect(pdf.numPages).toBe(order.length);
    for (const [i, n] of order.entries()) {
      const p = await pdf.getPage(i + 1);
      const edited = suffix !== "" && n !== 1;
      expect(p.rotate).toBe(edited ? 90 : 0);
      expect(p.view).toEqual(edited ? [30, 0, 600, 800] : [0, 0, 600, 800]);
      const text = (await p.getTextContent()).items
        .map((t) => ("str" in t ? t.str : ""))
        .join("");
      expect(text).toContain(["Overview", "Key figures", "Next steps"][n - 1]);
    }
    await task.destroy();
  }
});

test("touch drag, protect the last page and discard safely", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".doc").first().click();
  await page.getByLabel("Organize pages").click();
  const grip = page.getByLabel("Move original page 1");
  const box = (await grip.boundingBox())!;
  const target = (await page.getByLabel("Move original page 2").boundingBox())!;
  const session = await page.context().newCDPSession(page);
  for (let i = 0; i <= 15; i++) {
    await session.send("Input.dispatchTouchEvent", {
      type: i ? "touchMove" : "touchStart",
      touchPoints: [
        { x: box.x + 20 + ((target.x - box.x) * i) / 15, y: box.y + 20 },
      ],
    });
    await page.waitForTimeout(18);
  }
  await session.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await expect(page.locator(".position small").first()).toHaveText("From 2");
  await page.waitForTimeout(250);
  await page.getByText("Select all", { exact: true }).click();
  await expect(
    page.locator(".orgActions").getByText("Delete", { exact: true }),
  ).toBeDisabled();
  await page.keyboard.press("Escape");
  await page.getByText("Discard changes").click();
  await expect(page.locator("dialog")).toHaveCount(0);
  await expect(page.locator("nav")).toContainText("1 / 3");
});
