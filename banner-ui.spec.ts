import { test, expect } from "@playwright/test";

async function mockNative(
  page: import("@playwright/test").Page,
  consent: boolean,
) {
  await page.addInitScript((allowed) => {
    const scope = window as any;
    const callbacks = new Map<string, (value: unknown) => void>();
    scope.CapacitorCustomPlatform = { name: "android" };
    scope.__bannerCalls = [];
    scope.__emitBannerSize = (height: number) =>
      callbacks.get("bannerAdSizeChanged")?.({ width: 320, height });
    const methods = (names: string[]) =>
      names.map((name) => ({
        name,
        rtype: name === "addListener" ? "callback" : "promise",
      }));
    scope.Capacitor = {
      PluginHeaders: [
        {
          name: "AdMob",
          methods: methods([
            "addListener",
            "removeListener",
            "requestConsentInfo",
            "initialize",
            "showBanner",
            "removeBanner",
          ]),
        },
        { name: "Filesystem", methods: methods(["readdir"]) },
        { name: "FolioChrome", methods: methods(["apply"]) },
        { name: "SystemBars", methods: methods(["setStyle"]) },
        { name: "SplashScreen", methods: methods(["hide"]) },
      ],
      nativeCallback: (
        _plugin: string,
        _method: string,
        options: { eventName: string },
        cb: (value: unknown) => void,
      ) => {
        callbacks.set(options.eventName, cb);
        return "listener-1";
      },
      nativePromise: async (plugin: string, method: string, options: any) => {
        if (plugin === "AdMob") scope.__bannerCalls.push({ method, options });
        if (method === "requestConsentInfo")
          return {
            status: allowed ? "NOT_REQUIRED" : "REQUIRED",
            isConsentFormAvailable: false,
            canRequestAds: allowed,
          };
        if (method === "removeListener") callbacks.delete(options.eventName);
        if (method === "readdir") return { files: [] };
        return {};
      },
    };
  }, consent);
}

test("denied consent leaves no empty banner space", async ({ page }) => {
  await mockNative(page, false);
  await page.goto("/");
  await page.locator("nav").getByText("Activity").click();
  await expect
    .poll(() =>
      page.evaluate(() =>
        (window as any).__bannerCalls.some(
          (e: any) => e.method === "requestConsentInfo",
        ),
      ),
    )
    .toBe(true);
  await expect(page.locator(".bannerSlot")).toHaveCSS("height", "0px");
  expect(
    await page.evaluate(() =>
      (window as any).__bannerCalls.some((e: any) => e.method === "showBanner"),
    ),
  ).toBe(false);
});

test("banner space follows native size and is released after a failed load", async ({
  page,
}) => {
  await mockNative(page, true);
  await page.goto("/");
  await page.locator("nav").getByText("Activity").click();
  await expect
    .poll(() =>
      page.evaluate(() =>
        (window as any).__bannerCalls.some(
          (e: any) => e.method === "showBanner",
        ),
      ),
    )
    .toBe(true);
  const slot = page.locator(".bannerSlot");
  await expect(slot).toHaveCSS("height", "0px");
  await page.evaluate(() => (window as any).__emitBannerSize(50));
  await expect(slot).toHaveCSS("height", "74px");
  await page.evaluate(() => (window as any).__emitBannerSize(0));
  await expect(slot).toHaveCSS("height", "0px");
  await page.evaluate(() => (window as any).__emitBannerSize(50));
  await expect(slot).toHaveCSS("height", "74px");
  await page.locator("nav").getByText("Home").click();
  await expect(slot).toHaveCount(0);
  await expect
    .poll(() =>
      page.evaluate(() =>
        (window as any).__bannerCalls.some(
          (e: any) => e.method === "removeBanner",
        ),
      ),
    )
    .toBe(true);
});
