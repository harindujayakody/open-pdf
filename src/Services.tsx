import { useState, useEffect, useRef } from "react";
import { Capacitor, type PluginListenerHandle } from "@capacitor/core";
import {
  AdMob,
  AdmobConsentStatus,
  BannerAdSize,
  BannerAdPosition,
  BannerAdPluginEvents,
} from "@capacitor-community/admob";
import { ChevronRight } from "lucide-react";
import { createBannerCoordinator } from "./bannerCoordinator";
const native = Capacitor.isNativePlatform();
const firebase =
  native &&
  Capacitor.isPluginAvailable("FirebaseMessaging") &&
  Capacitor.isPluginAvailable("FirebaseCrashlytics");
let consent: Promise<boolean> | undefined;
async function prepare() {
  let info = await AdMob.requestConsentInfo();
  if (
    info.status === AdmobConsentStatus.REQUIRED &&
    info.isConsentFormAvailable
  )
    info = await AdMob.showConsentForm();
  if (!info.canRequestAds) return false;
  await AdMob.initialize();
  return true;
}
const banners = createBannerCoordinator({
  prepare: async () => {
    const allowed = await (consent ??= prepare());
    if (!allowed) consent = undefined;
    return allowed;
  },
  show: (margin) =>
    AdMob.showBanner({
      adId:
        Capacitor.getPlatform() === "android"
          ? "ca-app-pub-3940256099942544/6300978111"
          : "ca-app-pub-3940256099942544/2934735716",
      isTesting: true,
      npa: true,
      adSize: BannerAdSize.BANNER,
      position: BannerAdPosition.BOTTOM_CENTER,
      margin,
    }),
  remove: () => AdMob.removeBanner(),
  onError: () => {
    consent = undefined;
  },
});
export function Banner() {
  const slot = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);
  useEffect(() => {
    if (!native || localStorage.ads === "off") return;
    let active = true;
    let listening = false;
    let listener: PluginListenerHandle | undefined;
    const banner = banners.mount();
    const update = () => {
      if (listening && slot.current)
        banner.update(
          Math.max(
            0,
            Math.ceil(
              innerHeight - slot.current.getBoundingClientRect().bottom,
            ) + 10,
          ),
          innerWidth,
        );
    };
    const observer = new ResizeObserver(update);
    if (slot.current) observer.observe(slot.current);
    window.addEventListener("resize", update);
    // Native banner loading is asynchronous. Reserve space only while the
    // plugin reports a displayed ad, including after a failed load or denial.
    void AdMob.addListener(BannerAdPluginEvents.SizeChanged, (size) => {
      if (active)
        setHeight(
          Number.isFinite(size.height) && size.height > 0
            ? Math.ceil(size.height) + 24
            : 0,
        );
    })
      .then((handle) => {
        if (!active) {
          void handle.remove();
          return;
        }
        listener = handle;
        listening = true;
        update();
      })
      .catch(() => {
        // Without size events we cannot safely position the native overlay.
      });
    return () => {
      active = false;
      if (listener) void listener.remove();
      observer.disconnect();
      window.removeEventListener("resize", update);
      banner.dispose();
    };
  }, []);
  return native && localStorage.ads !== "off" ? (
    <div ref={slot} className="bannerSlot" style={{ height }} />
  ) : null;
}
export function Services() {
  const [notice, msg] = useState(""),
    [page, view] = useState(""),
    [waiting, wait] = useState(false);
  const [ads, allow] = useState(localStorage.ads !== "off");
  const [push, setPush] = useState(localStorage.push === "on"),
    [crash, setCrash] = useState(localStorage.crash === "on");
  async function change(action: () => Promise<void>) {
    wait(true);
    msg("");
    try {
      await action();
    } catch {
      msg("Option unavailable. Check permissions and network access.");
    } finally {
      wait(false);
    }
  }
  async function notifications() {
    const { FirebaseMessaging: m } =
      await import("@capacitor-firebase/messaging");
    const options = { topic: "openpdf_updates" };
    if (push) {
      await m.unsubscribeFromTopic(options);
      await m.deleteToken();
    } else {
      if ((await m.requestPermissions()).receive !== "granted") throw Error();
      await m.getToken();
      await m.subscribeToTopic(options);
    }
    localStorage.push = push ? "off" : "on";
    setPush(!push);
  }
  async function diagnostics() {
    const { FirebaseCrashlytics: c } =
      await import("@capacitor-firebase/crashlytics");
    await c.setEnabled({ enabled: !crash });
    localStorage.crash = crash ? "off" : "on";
    setCrash(!crash);
    msg("Restart OpenPDF to apply diagnostic changes.");
  }
  return (
    <section className="services">
      <h2>About & privacy</h2>
      {[
        "About OpenPDF",
        "Privacy policy",
        "Data & permissions",
        "Terms & support",
      ].map((label, i) => (
        <button
          key={label}
          onClick={() => view(["about", "privacy", "data", "terms"][i])}
        >
          {label}
          <ChevronRight size={17} />
        </button>
      ))}
      {page && (
        <>
          <button onClick={() => view("")}>Close details ×</button>
          <iframe title="OpenPDF information" src={"/info.html#" + page} />
        </>
      )}
      {native && (
        <>
          <button
            aria-pressed={ads}
            onClick={() => {
              localStorage.ads = ads ? "off" : "on";
              allow(!ads);
            }}
          >
            Test ads <span>{ads ? "On" : "Off"}</span>
          </button>
          <button
            disabled={waiting}
            onClick={() =>
              change(async () => {
                await AdMob.requestConsentInfo();
                await AdMob.showPrivacyOptionsForm();
                consent = undefined;
              })
            }
          >
            Ad privacy choices
            <ChevronRight size={17} />
          </button>
        </>
      )}
      {firebase && (
        <>
          <button
            disabled={waiting}
            aria-pressed={push}
            onClick={() => change(notifications)}
          >
            Update notifications<span>{push ? "On" : "Off"}</span>
          </button>
          <button
            disabled={waiting}
            aria-pressed={crash}
            onClick={() => change(diagnostics)}
          >
            Crash reports<span>{crash ? "On" : "Off"}</span>
          </button>
        </>
      )}
      {notice && <p role="status">{notice}</p>}
    </section>
  );
}
