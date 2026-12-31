import { test, expect } from "@playwright/test";
import { createBannerCoordinator } from "./src/bannerCoordinator";

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

test("a pending banner is removed before its replacement is shown", async () => {
  const events: string[] = [];
  const firstShow = deferred<void>();
  const coordinator = createBannerCoordinator({
    prepare: async () => true,
    show: async (margin) => {
      events.push(`show ${margin}`);
      if (margin === 60) await firstShow.promise;
    },
    remove: async () => {
      events.push("remove");
    },
    onError: () => {
      events.push("error");
    },
  });
  const old = coordinator.mount();
  old.update(60);
  await expect.poll(() => events).toEqual(["show 60"]);
  old.dispose();
  const next = coordinator.mount();
  next.update(80);
  firstShow.resolve();
  await coordinator.settled();
  expect(events).toEqual(["show 60", "remove", "show 80"]);
  next.dispose();
  await coordinator.settled();
  expect(events).toEqual(["show 60", "remove", "show 80", "remove"]);
});

test("resize uses the newest margin and ignores an older owner", async () => {
  const events: string[] = [];
  const consent = deferred<boolean>();
  const coordinator = createBannerCoordinator({
    prepare: () => consent.promise,
    show: async (margin) => {
      events.push(`show ${margin}`);
    },
    remove: async () => {
      events.push("remove");
    },
    onError: () => {
      events.push("error");
    },
  });
  const old = coordinator.mount();
  old.update(60);
  await Promise.resolve();
  old.update(70);
  old.update(90);
  consent.resolve(true);
  await coordinator.settled();
  expect(events).toEqual(["show 90"]);
  old.update(90);
  const next = coordinator.mount();
  next.update(50);
  old.dispose();
  await coordinator.settled();
  expect(events).toEqual(["show 90", "remove", "show 50"]);
  next.dispose();
  await coordinator.settled();
  expect(events).toEqual(["show 90", "remove", "show 50", "remove"]);
});

test("viewport width changes refresh placement when the bottom margin is unchanged", async () => {
  const shown: number[] = [];
  const coordinator = createBannerCoordinator({
    prepare: async () => true,
    show: async (margin) => {
      shown.push(margin);
    },
    remove: async () => {},
    onError: () => {
      throw Error("Unexpected banner error");
    },
  });
  const banner = coordinator.mount();
  banner.update(84, 412);
  await coordinator.settled();
  banner.update(84, 864);
  await coordinator.settled();
  banner.update(84, 864);
  await coordinator.settled();
  banner.update(84, 412);
  await coordinator.settled();
  expect(shown).toEqual([84, 84, 84]);
  banner.dispose();
  await coordinator.settled();
});

test("width changes during consent only show the latest placement", async () => {
  const consent = deferred<boolean>();
  const shown: number[] = [];
  const coordinator = createBannerCoordinator({
    prepare: () => consent.promise,
    show: async (margin) => {
      shown.push(margin);
    },
    remove: async () => {},
    onError: () => {
      throw Error("Unexpected banner error");
    },
  });
  const banner = coordinator.mount();
  banner.update(84, 412);
  await Promise.resolve();
  banner.update(84, 864);
  consent.resolve(true);
  await coordinator.settled();
  expect(shown).toEqual([84]);
  banner.dispose();
  await coordinator.settled();
});

test("closing while consent is pending never shows an ad", async () => {
  const consent = deferred<boolean>();
  const events: string[] = [];
  const coordinator = createBannerCoordinator({
    prepare: () => consent.promise,
    show: async () => {
      events.push("show");
    },
    remove: async () => {
      events.push("remove");
    },
    onError: () => {
      events.push("error");
    },
  });
  const banner = coordinator.mount();
  banner.update(40);
  await Promise.resolve();
  banner.dispose();
  consent.resolve(true);
  await coordinator.settled();
  expect(events).toEqual(["remove"]);
});

test("a replacement with no consent removes the previous banner", async () => {
  let allowed = true;
  const events: string[] = [];
  const coordinator = createBannerCoordinator({
    prepare: async () => allowed,
    show: async () => {
      events.push("show");
    },
    remove: async () => {
      events.push("remove");
    },
    onError: () => {
      events.push("error");
    },
  });
  const first = coordinator.mount();
  first.update(40);
  await coordinator.settled();
  allowed = false;
  const second = coordinator.mount();
  second.update(40);
  first.dispose();
  await coordinator.settled();
  expect(events).toEqual(["show", "remove"]);
  second.dispose();
  await coordinator.settled();
});

test("a denied request or failed native call can be retried", async () => {
  let allowed = false,
    fail = true;
  const events: string[] = [];
  const coordinator = createBannerCoordinator({
    prepare: async () => allowed,
    show: async () => {
      if (fail) throw Error("failed");
      events.push("show");
    },
    remove: async () => {
      events.push("remove");
    },
    onError: () => {
      events.push("error");
    },
  });
  const banner = coordinator.mount();
  banner.update(40);
  await coordinator.settled();
  expect(events).toEqual([]);
  allowed = true;
  banner.update(40);
  await coordinator.settled();
  expect(events).toEqual(["error"]);
  fail = false;
  banner.update(40);
  await coordinator.settled();
  expect(events).toEqual(["error", "show"]);
  banner.dispose();
  await coordinator.settled();
});
