import { test, expect } from "@playwright/test";

test("close keeps the sheet mounted during its exit animation", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("main").getByText("Merge PDF", { exact: true }).click();
  const state = await page.evaluate(() => {
    const dialog = document.querySelector<HTMLDialogElement>("dialog.shade")!;
    const section = dialog.querySelector("section")!;
    dialog.querySelector<HTMLButtonElement>("button.close")!.click();
    dialog.querySelector<HTMLButtonElement>("button.close")!.click();
    return {
      open: dialog.open,
      exits: section
        .getAnimations()
        .filter((a) => a.effect?.getTiming().duration === 180).length,
    };
  });
  expect(state).toEqual({ open: true, exits: 1 });
  await expect(page.locator("dialog.shade")).toHaveCount(0);
});

test("Android back closes a conversion after the exit animation", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("main").getByText("Compress", { exact: true }).click();
  await expect(page.locator("dialog.convert")).toBeVisible();
  await page.evaluate(() => {
    document.dispatchEvent(
      new CustomEvent("ionBackButton", {
        detail: {
          register: (_priority: number, callback: () => void) => callback(),
        },
      }),
    );
  });
  await expect(page.locator("dialog.convert")).toHaveCount(0);
});

test("dialogs animate on close and restore the invoking control", async ({
  page,
}) => {
  await page.goto("/");
  const merge = page.locator("main").getByText("Merge PDF", { exact: true });
  await merge.click();
  const action = page.locator("dialog.shade");
  await action.getByLabel("Close", { exact: true }).click();
  await expect(action).toHaveCount(0);
  await expect(merge).toBeFocused();
  const compress = page.locator("main").getByText("Compress", { exact: true });
  await compress.click();
  const convert = page.locator("dialog.convert");
  await page.keyboard.press("Escape");
  await expect(convert).toHaveCount(0);
  await expect(compress).toBeFocused();
  const options = page.getByLabel("Options for Project Proposal.pdf");
  await options.click();
  await page
    .locator("dialog.shade")
    .getByLabel("Close", { exact: true })
    .click();
  await expect(page.locator("dialog.shade")).toHaveCount(0);
  await expect(options).toBeFocused();
  await page.getByLabel("Settings", { exact: true }).click();
  const clear = page.getByText("Clear data", { exact: true });
  await clear.click();
  const erase = page.locator("dialog.erase");
  await erase.getByText("Cancel", { exact: true }).click();
  await expect(erase).not.toHaveAttribute("open", "");
  await expect(clear).toBeFocused();
  await clear.click();
  await page.keyboard.press("Escape");
  await expect(erase).not.toHaveAttribute("open", "");
  await expect(clear).toBeFocused();
});

test("organizer panel and discard confirmation close without losing focus", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".doc").first().click();
  const open = page.getByLabel("Organize pages");
  await open.click();
  const dialog = page.locator("dialog.organizer");
  await dialog.getByLabel("Select original page 1").click();
  const crop = dialog.getByRole("button", { name: "Crop", exact: true });
  await crop.click();
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(dialog.locator(".shade")).toHaveCount(0);
  await expect(crop).toBeFocused();
  await dialog.getByRole("button", { name: "Rotate", exact: true }).click();
  await dialog.getByLabel("Close organizer").click();
  await expect(dialog.getByText("Discard edits?")).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(dialog.locator(".shade")).toHaveCount(0);
  await dialog.getByLabel("Close organizer").click();
  await dialog.getByText("Discard changes", { exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(open).toBeFocused();
});

test("reduced motion closes dialogs immediately", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.locator("main").getByText("Merge PDF", { exact: true }).click();
  const result = await page.evaluate(() => {
    const dialog = document.querySelector<HTMLDialogElement>("dialog.shade")!;
    const section = dialog.querySelector("section")!;
    dialog.querySelector<HTMLButtonElement>("button.close")!.click();
    return section.getAnimations().filter((a) => a.playState === "running")
      .length;
  });
  expect(result).toBe(0);
  await expect(page.locator("dialog.shade")).toHaveCount(0);
});
