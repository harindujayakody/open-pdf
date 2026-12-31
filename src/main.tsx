import { flushSync } from "react-dom";
function transition(change: () => void, back = false) {
  if (
    !document.startViewTransition ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    return change();
  document.documentElement.dataset.back = String(back);
  document.startViewTransition(() => flushSync(change));
}
import { Preferences, formatSize } from "./Preferences";
import { SheetHandle } from "./SheetHandle";
import { closeWithMotion } from "./closeMotion";
import { Desk } from "./Desk";
import {
  Plus,
  ScanLine,
  FilePenLine,
  ArrowUpRight,
  LayoutGrid,
  List,
  Menu,
} from "lucide-react";

import "./theme.css";
import { Button } from "./components/ui/button";
import { Input } from "./components/ui/input";
import { Separator } from "./components/ui/separator";
import {
  Search,
  FileText,
  Layers,
  BookOpen,
  ArrowLeftRight,
  Clock3,
  ArrowRight,
} from "lucide-react";
import Convert, { conversions } from "./Convert";
import {
  Minimize2,
  ChartPie,
  Images,
  FileImage,
  Image as Picture,
  EllipsisVertical,
} from "lucide-react";
import { lazy, Suspense } from "react";
const Viewer = lazy(() => import("./Viewer"));
import * as library from "./library";
import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  IonApp,
  IonMenu,
  IonPage,
  IonContent,
  IonHeader,
  IonFooter,
  setupIonicReact,
} from "@ionic/react";
import "@ionic/react/css/core.css";
import "@ionic/react/css/structure.css";
import "@fontsource/poppins/latin-600.css";
import "@fontsource/poppins/latin-700.css";
import "@fontsource-variable/inter";
import { Services, Banner } from "./Services";
const Studio = lazy(() => import("./Studio"));
import {
  Settings,
  House,
  Grid2X2,
  Folder,
  History,
  Files,
  RotateCw,
  CopyMinus,
  ArrowDownUp,
  FileSearch,
  FileX2,
  ChevronRight,
  ChevronLeft,
  X,
  MoreHorizontal,
  Download,
  Share2,
} from "lucide-react";
import {
  Capacitor,
  registerPlugin,
  SystemBars,
  SystemBarsStyle,
} from "@capacitor/core";
import { SplashScreen } from "@capacitor/splash-screen";
import { menuController, createAnimation } from "@ionic/core/components";
const chromeTheme = registerPlugin<{
  apply(options: { dark: boolean }): Promise<void>;
}>("FolioChrome");
import "./style.css";
import "./library-ui.css";
import "./open.css";
setupIonicReact({ mode: "ios" });
menuController.registerAnimation("overlay", (menu) => {
  const slide = createAnimation()
    .addElement(menu.menuInnerEl)
    .fromTo(
      "transform",
      "translateX(" + (menu.isEndSide ? 1 : -1) * (menu.width + 20) + "px)",
      "translateX(0)",
    );
  const shade = createAnimation()
    .addElement(menu.backdropEl)
    .fromTo("opacity", "0", "1");
  return createAnimation()
    .duration(matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : 340)
    .addAnimation([slide, shade]);
});
const tabs = ["Home", "Tools", "Files", "Activity"];
const icons = [House, Grid2X2, Folder, History];
const tools = [
  "Merge PDF",
  "Extract pages",
  "Rotate PDF",
  "Delete pages",
  "Reverse PDF",
  "View PDF",
  ...conversions,
  "Edit PDF",
  "Scan document",
];
const glyphs = [
  Files,
  CopyMinus,
  RotateCw,
  FileX2,
  ArrowDownUp,
  FileSearch,
  Minimize2,
  ChartPie,
  Images,
  FileImage,
  Picture,
  FilePenLine,
  ScanLine,
];
type Doc = { name: string; count?: number; entry?: library.Entry };
const samples: Doc[] = [
  { name: "Project Proposal.pdf", count: 3 },
  { name: "Monthly Report.pdf", count: 2 },
  { name: "Meeting Notes.pdf", count: 1 },
];
const groups = [
  { name: "Create & edit", icon: FilePenLine, ids: [11, 12] },
  { name: "Organize", icon: Layers, ids: [0, 1, 2, 3, 4] },
  { name: "Read & optimize", icon: BookOpen, ids: [5, 6, 7] },
  { name: "Convert", icon: ArrowLeftRight, ids: [8, 9, 10] },
];
function App() {
  const [studio, edit] = useState("");
  const [category, filter] = useState("All");
  const aliases = [
    "join combine",
    "split separate",
    "turn",
    "remove",
    "flip",
    "read open",
    "reduce shrink",
    "size breakdown",
    "jpg png photo",
    "jpeg",
    "image",
    "fill form fields type ocr",
    "camera capture paper",
  ];
  const matches = (i: number) => match(tools[i] + " " + aliases[i]);
  const getShown = () =>
    groups
      .filter((g) => category === "All" || category === g.name)
      .map((g) => ({ ...g, ids: g.ids.filter(matches) }))
      .filter((g) => g.ids.length);
  const [grid, setGrid] = useState(false);
  const [query, search] = useState("");
  const match = (s: string) =>
    s.toLowerCase().includes(query.trim().toLowerCase());

  const [conversion, convert] = useState("");
  const dialogOpener = useRef<HTMLElement | null>(null);
  const [drawerVisible, setDrawerVisible] = useState(false);
  const menu = useRef<HTMLIonMenuElement>(null),
    content = useRef<HTMLIonContentElement>(null),
    picker = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState("Home");
  const [theme, setTheme] = useState(localStorage.theme || "Light");
  const [docs, setDocs] = useState<Doc[]>([]),
    [activity, setActivity] = useState<string[]>(() =>
      JSON.parse(localStorage.activity || "[]"),
    );
  const [action, setAction] = useState(""),
    [files, setFiles] = useState<File[]>([]),
    [pages, setPages] = useState("1");
  const [selected, select] = useState<Doc>(),
    [busy, setBusy] = useState(false),
    [error, fail] = useState("");
  const [view, setView] = useState<File>(),
    [page, setPage] = useState(1),
    [total, setTotal] = useState(0);
  const [current, setCurrent] = useState<library.Entry>();
  const [rename, setRename] = useState("");
  const [confirming, confirmRemove] = useState(false);
  async function refresh() {
    const entries = await library.list();
    const hidden = JSON.parse(localStorage.hiddenSamples || "[]");
    setDocs([
      ...entries.map((entry) => ({ name: entry.name, entry })),
      ...samples.filter(
        (s) =>
          !hidden.includes(s.name) && !entries.some((e) => e.name === s.name),
      ),
    ]);
  }
  useEffect(() => {
    refresh().catch(() => fail("Unable to load saved files."));
    void library.cleanShares().catch(() => {});
  }, []);
  useEffect(() => {
    localStorage.activity = JSON.stringify(activity.slice(0, 100));
  }, [activity]);
  useEffect(() => {
    if (current && view) {
      localStorage.setItem("reading:" + current.id, String(page));
      void library
        .remember(current.id, { page })
        .catch(() => fail("Could not save reading position."));
    }
  }, [page, current, view]);
  useEffect(() => {
    if (!current || !total) return;
    void library.remember(current.id, { count: total }).catch(() => {});
    setDocs((ds) =>
      ds.map((d) =>
        d.entry?.id === current.id
          ? { ...d, entry: { ...d.entry!, count: total } }
          : d,
      ),
    );
  }, [current, total]);
  const worker = useRef<Worker | null>(null);
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    function apply() {
      const dark = theme === "System" ? media.matches : theme === "Dark";
      document.documentElement.dataset.theme = dark ? "dark" : "light";
      if (Capacitor.getPlatform() === "android")
        void chromeTheme.apply({ dark }).catch(console.warn);
      if (Capacitor.isNativePlatform())
        void SystemBars.setStyle({
          style: dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light,
        }).catch(console.warn);
    }
    localStorage.theme = theme;
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [theme]);
  useEffect(() => {
    void SplashScreen.hide();
  }, []);
  useEffect(() => {
    const back = async () => {
      if (document.querySelector("dialog.erase[open]")) return;
      if (studio) {
        transition(() => edit(""), true);
        return;
      }
      if (conversion) {
        document
          .querySelector<HTMLDialogElement>("dialog.convert")
          ?.dispatchEvent(new Event("cancel", { cancelable: true }));
        return;
      }
      const organizer =
        document.querySelector<HTMLDialogElement>("dialog.organizer");
      if (organizer) {
        organizer.dispatchEvent(new Event("cancel", { cancelable: true }));
        return;
      }
      if (await menu.current?.isOpen()) await menu.current?.close();
      else if (action || selected || busy || error) dismissOverlay();
      else if (view) transition(reset, true);
      else navigate("Home");
    };
    document.addEventListener("ionBackButton", onBack);
    function onBack(e: Event) {
      (e as CustomEvent).detail.register(10, back);
    }
    function key(e: KeyboardEvent) {
      if (e.key === "Escape" && !document.querySelector("dialog.organizer"))
        void back();
    }
    window.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("ionBackButton", onBack);
      window.removeEventListener("keydown", key);
    };
  });
  const importing = useRef<AbortController | null>(null);
  function reset() {
    edit("");
    convert("");
    importing.current?.abort();
    worker.current?.terminate();
    setBusy(false);
    fail("");
    setAction("");
    select(undefined);
    setFiles([]);
    setView(undefined);
    setCurrent(undefined);
    setRename("");
    confirmRemove(false);
    setPage(1);
    setTotal(0);
    setPages("1");
  }
  function navigate(t: string) {
    void menu.current?.close();
    transition(
      () => {
        reset();
        search("");
        filter("All");
        setTab(t);
      },
      t === "Home" || tabs.indexOf(t) < tabs.indexOf(tab),
    );

    void content.current?.scrollToTop(0);
  }
  async function open(file: File, existing?: library.Entry) {
    reset();
    setBusy(true);
    const controller = new AbortController();
    importing.current = controller;
    const signal = controller.signal;
    try {
      if (!(await file.slice(0, 1024).text()).includes("%PDF-")) {
        if (!signal.aborted) fail("Choose a valid PDF file.");
        return;
      }
      const entry = existing || (await library.store(file, signal));
      if (signal.aborted) {
        if (!existing) await library.remove(entry.id);
        return;
      }
      if (existing) await library.remember(entry.id, { opened: Date.now() });
      await refresh();
      if (signal.aborted) return;
      setPage(
        Number(localStorage.getItem("reading:" + entry.id)) || entry.page,
      );
      setCurrent(entry);
      transition(() => setView(file));
      setActivity((a) => ["Opened " + file.name, ...a].slice(0, 100));
      void content.current?.scrollToTop(0);
    } catch {
      if (!signal.aborted)
        fail(
          "Could not store this PDF. Check available storage and try again.",
        );
    } finally {
      if (!signal.aborted) setBusy(false);
    }
  }
  async function reopen(d: Doc) {
    if (!d.entry) return run(d);
    try {
      await open(await library.read(d.entry), d.entry);
    } catch {
      fail("Cannot read this saved copy. Import the original again.");
    }
  }
  async function manage(d: Doc, remove: boolean) {
    try {
      if (remove) {
        if (d.entry) await library.remove(d.entry.id);
        if (samples.some((s) => s.name === d.name))
          localStorage.hiddenSamples = JSON.stringify([
            ...JSON.parse(localStorage.hiddenSamples || "[]"),
            d.name,
          ]);
        setActivity((a) => a.filter((x) => x !== "Opened " + d.name));
      } else if (d.entry) {
        const name = rename.trim().replace(/\.pdf$/i, "") + ".pdf";
        await library.remember(d.entry.id, { name });
      }
      await refresh();
      reset();
    } catch {
      fail("Unable to update the local library.");
    }
  }
  function run(sample?: Doc) {
    setBusy(true);
    fail("");
    const w = new Worker(new URL("./engine.ts", import.meta.url), {
      type: "module",
    });
    worker.current = w;
    w.onerror = () => {
      setBusy(false);
      fail("The PDF worker failed to start.");
    };
    w.onmessage = ({ data }) => {
      w.terminate();
      setBusy(false);
      if (data.error) {
        fail(data.error);
        return;
      }
      open(
        new File([data.bytes], sample?.name || action + ".pdf", {
          type: "application/pdf",
        }),
      );
    };
    w.postMessage({
      files,
      action,
      pages,
      name: sample?.name,
      count: sample?.count,
    });
  }
  function choose(t: string) {
    dialogOpener.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    void menu.current?.close();
    reset();
    if (tools.slice(11).includes(t)) transition(() => edit(t));
    else if (conversions.includes(t)) convert(t);
    else if (t === "View PDF") picker.current?.click();
    else setAction(t);
  }
  async function save(share: boolean) {
    if (!view || !current) return;
    try {
      await library.send(view, current.id, share);
    } catch (e) {
      if (!/abort|cancel/i.test(String(e)))
        fail("Export failed. Check the destination and available space.");
    }
  }
  const shown = getShown();
  const home = tab === "Home",
    overlay = !!(action || selected || busy || error);
  const modal = useRef<HTMLDialogElement>(null);
  function dismissOverlay(startTransform?: string) {
    importing.current?.abort();
    worker.current?.terminate();
    closeWithMotion(
      modal.current?.querySelector("section") ?? null,
      () => (view ? fail("") : reset()),
      startTransform,
    );
  }
  useEffect(() => {
    const el = modal.current;
    if (!overlay || !el) return;
    const previous = dialogOpener.current ?? document.activeElement;
    el.showModal();
    function trap(event: KeyboardEvent) {
      if (event.key !== "Tab") return;
      const items = el!.querySelectorAll<HTMLElement>(
        "button:enabled,input:enabled:not([hidden])",
      );
      const first = items[0],
        last = items[items.length - 1];
      if (document.activeElement === (event.shiftKey ? first : last)) {
        event.preventDefault();
        (event.shiftKey ? last : first)?.focus();
      }
    }
    el.addEventListener("keydown", trap);
    return () => {
      el.removeEventListener("keydown", trap);
      el.close();
      if (previous instanceof HTMLElement && previous.isConnected)
        previous.focus();
      dialogOpener.current = null;
    };
  }, [overlay]);
  const savedDocs = docs.flatMap((d) => (d.entry ? [d.entry] : []));
  const visibleDocs = docs.filter((d) => match(d.name));
  const toolButton = (i: number, quick = false) => {
    const Icon = glyphs[i],
      name = tools[i];
    return (
      <Button variant="ghost" key={name} onClick={() => choose(name)}>
        <span>
          <Icon />
        </span>
        {quick
          ? [
              "Merge PDF",
              "Extract",
              "Rotate",
              "",
              "",
              "",
              "Compress",
              "",
              "Image to PDF",
            ][i]
          : name}
        {quick ? <ArrowUpRight className="toolArrow" /> : <ChevronRight />}
      </Button>
    );
  };
  const brand = (
    <span className="brand">
      <img src="/mark.svg" width="34" alt="" />
      OpenPDF
    </span>
  );
  const links = tabs.map((t, i) => {
    const Icon = icons[i];
    return (
      <button
        key={t}
        aria-current={tab === t ? "page" : undefined}
        onClick={() => navigate(t)}
      >
        <Icon size={22} />
        <span>{t}</span>
      </button>
    );
  });
  return (
    <IonApp>
      <IonMenu
        onIonWillOpen={() => setDrawerVisible(true)}
        onIonDidClose={() => setDrawerVisible(false)}
        ref={menu}
        contentId="main"
        type="overlay"
        maxEdgeStart={28}
        swipeGesture={!view && !overlay && !conversion && !studio}
      >
        <IonContent>
          <aside>
            <div className="drawerTitle">
              <Button
                variant="ghost"
                size="icon"
                aria-label="Close drawer"
                onClick={() => menu.current?.close()}
              >
                <X />
              </Button>
              {brand}
            </div>

            <div className="drawerLinks">{links}</div>
            <Separator />
            <div className="drawerCaption">Quick actions</div>
            <div className="drawerShortcuts">
              {[12, 11, 0, 6, 8].map((i) => toolButton(i))}
            </div>
            <div className="drawerBottom">
              <Separator />
              <button onClick={() => navigate("Settings")}>
                <Settings size={21} />
                Settings<small>{theme}</small>
                <ChevronRight size={16} />
              </button>
              <Button className="drawerOpen" onClick={() => choose("View PDF")}>
                <Plus />
                Open a PDF
              </Button>
            </div>
          </aside>
        </IonContent>
      </IonMenu>
      <IonPage id="main">
        <IonHeader>
          <header>
            <button
              aria-label={studio || view ? "Back" : "Open menu"}
              onClick={() =>
                studio
                  ? transition(() => edit(""), true)
                  : view
                    ? transition(reset, true)
                    : menu.current?.open()
              }
            >
              {studio || view ? <ChevronLeft /> : <Menu />}
            </button>
            {studio ? (
              <strong>{studio}</strong>
            ) : view ? (
              <strong className="viewName">{view.name}</strong>
            ) : home ? (
              brand
            ) : (
              <strong key={tab}>{tab}</strong>
            )}
            {studio ? null : view ? (
              <div className="exports">
                <button
                  aria-label="Edit PDF"
                  onClick={() => transition(() => edit("Edit PDF"))}
                >
                  <FilePenLine size={20} />
                </button>
                <button
                  aria-label="PDF tools"
                  onClick={(e) => {
                    dialogOpener.current = e.currentTarget;
                    convert("Compress PDF");
                  }}
                >
                  <EllipsisVertical size={21} />
                </button>
                <button aria-label="Save a copy" onClick={() => save(false)}>
                  <Download size={21} />
                </button>
                <button
                  aria-label="Share PDF"
                  onClick={() =>
                    library.canShare(view)
                      ? save(true)
                      : fail(
                          "This browser does not support file sharing. Use Save a copy to download the PDF.",
                        )
                  }
                >
                  <Share2 size={21} />
                </button>
              </div>
            ) : (
              <div className="headActions">
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label="Search"
                  onClick={() => navigate("Search")}
                >
                  <Search />
                </Button>
                {tab !== "Settings" && (
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="Settings"
                    onClick={() => navigate("Settings")}
                  >
                    <Settings />
                  </Button>
                )}
              </div>
            )}
          </header>
        </IonHeader>
        <IonContent ref={content}>
          <main
            data-screen={tab}
            key={studio || (view ? "viewer" : tab)}
            className={studio ? "studio" : view ? "reading" : ""}
          >
            {studio ? (
              <Suspense fallback={<p>Opening editor…</p>}>
                <Studio
                  source={view}
                  initialPage={page}
                  scan={studio === "Scan document"}
                  open={open}
                />
              </Suspense>
            ) : view ? (
              <Suspense fallback={<p role="status">Opening PDF…</p>}>
                <Viewer
                  file={view}
                  saved={refresh}
                  page={page}
                  loaded={setTotal}
                  jump={setPage}
                  fail={fail}
                />
              </Suspense>
            ) : (
              <>
                {home && (
                  <section className="launchpad">
                    <button
                      className="scanCard"
                      onClick={() => choose(tools[12])}
                    >
                      <span>Scan document</span>
                      <small>Capture pages with your camera</small>
                      <b>
                        <ScanLine size={19} /> Scan now
                      </b>
                      <img src="/scan.svg" alt="" />
                    </button>
                    <button onClick={() => choose(tools[11])}>
                      <FilePenLine />
                      Edit PDF
                      <ArrowUpRight />
                    </button>
                    <button onClick={() => choose("View PDF")}>
                      <Folder />
                      Open PDF
                      <ArrowUpRight />
                    </button>
                  </section>
                )}
                {home && savedDocs.length > 0 && (
                  <Desk
                    key={savedDocs[0]?.id || "empty"}
                    entry={savedDocs[0]}
                    browse={() => choose("View PDF")}
                    resume={() => reopen(docs[0])}
                  />
                )}
                {["Tools", "Files", "Search"].includes(tab) && (
                  <div className="find">
                    <Search size={19} />
                    <Input
                      type="search"
                      autoFocus={tab === "Search"}
                      placeholder={
                        tab === "Search"
                          ? "Search files and tools"
                          : "Search " + tab.toLowerCase()
                      }
                      aria-label={"Search " + tab.toLowerCase()}
                      value={query}
                      onChange={(e) => search(e.target.value)}
                    />
                    {query && (
                      <button
                        aria-label="Clear search"
                        onClick={() => search("")}
                      >
                        <X size={18} />
                      </button>
                    )}
                  </div>
                )}
                {["Search", "Tools"].includes(tab) && (
                  <div className="filters">
                    {["All", ...groups.map((g) => g.name)].map((c) => (
                      <button
                        key={c}
                        aria-pressed={category === c}
                        onClick={() => filter(c)}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                )}
                {home && (
                  <>
                    <h2>
                      Quick tools
                      <Button variant="link" onClick={() => navigate("Tools")}>
                        All tools <ArrowRight />
                      </Button>
                    </h2>
                    <div className="tools">
                      {[0, 6, 1, 8].map((i) => toolButton(i, true))}
                    </div>
                  </>
                )}
                {(tab === "Tools" || tab === "Search") &&
                  shown.map((g) => {
                    const ids = g.ids;
                    return ids.length ? (
                      <section key={g.name} className="toolGroup">
                        <h2>{g.name}</h2>
                        <div>{ids.map((i) => toolButton(i))}</div>
                      </section>
                    ) : null;
                  })}
                {(tab === "Tools" || tab === "Search") && !shown.length && (
                  <p role="status">
                    No matching tools. Try �scan�, �split� or �fill�.
                  </p>
                )}
                {(home || tab === "Files" || tab === "Search") && (
                  <>
                    <h2>
                      {home ? "Recent files" : "My files"}
                      <span className="listModes">
                        <button
                          aria-label={grid ? "List view" : "Grid view"}
                          onClick={() => setGrid(!grid)}
                        >
                          {grid ? <List /> : <LayoutGrid />}
                        </button>
                        {home && (
                          <button onClick={() => navigate("Files")}>
                            View all
                            <ChevronRight />
                          </button>
                        )}
                      </span>
                    </h2>
                    <section className={grid ? "list gallery" : "list"}>
                      {(home ? docs.slice(0, 4) : visibleDocs).map((d, i) => (
                        <div className="row" key={i}>
                          <button className="doc" onClick={() => reopen(d)}>
                            <span
                              aria-hidden
                              className={
                                "mini mini" +
                                samples.findIndex((s) => s.name === d.name)
                              }
                            >
                              {samples.some((s) => s.name === d.name) ? (
                                <>
                                  <b />
                                  {[0, 1, 2, 3, 4].map((n) => (
                                    <em key={n} />
                                  ))}
                                </>
                              ) : (
                                <FileText />
                              )}
                            </span>
                            <span>
                              {d.name}
                              <small>
                                {d.entry
                                  ? formatSize(d.entry.size) +
                                    (d.entry.count
                                      ? " · " +
                                        d.entry.count +
                                        (d.entry.count === 1
                                          ? " page"
                                          : " pages")
                                      : " · Saved locally")
                                  : "Sample · " +
                                    d.count +
                                    (d.count === 1 ? " page" : " pages")}
                              </small>
                            </span>
                          </button>
                          <button
                            aria-label={"Options for " + d.name}
                            onClick={(e) => {
                              dialogOpener.current = e.currentTarget;
                              select(d);
                              setRename(d.name);
                            }}
                          >
                            <MoreHorizontal size={20} />
                          </button>
                        </div>
                      ))}
                      {!visibleDocs.length && (
                        <p>
                          {query
                            ? "No matching files."
                            : "Open a PDF to start your library."}
                        </p>
                      )}
                    </section>
                  </>
                )}
                {tab === "Activity" && (
                  <>
                    <h2>
                      Recent activity
                      <button onClick={() => setActivity([])}>Clear</button>
                    </h2>
                    {activity.length ? (
                      activity.map((s, i) => (
                        <div className="event" key={i}>
                          <Clock3 size={18} />
                          {s}
                        </div>
                      ))
                    ) : (
                      <p>Open a PDF to see your activity here.</p>
                    )}
                  </>
                )}
                {tab === "Settings" && <Services />}
                {tab === "Settings" && (
                  <Preferences
                    theme={theme}
                    change={setTheme}
                    entries={savedDocs}
                    events={activity.length}
                    cleared={async () => {
                      setActivity([]);
                      await refresh();
                    }}
                  />
                )}
              </>
            )}
          </main>
        </IonContent>
        {!studio && (
          <IonFooter>
            {tab === "Activity" &&
              !drawerVisible &&
              !view &&
              !overlay &&
              !conversion && <Banner />}
            <nav
              className={view ? "pager" : "dock"}
              style={
                {
                  "--tab": tabs.indexOf(tab) + (tabs.indexOf(tab) > 1 ? 1 : 0),
                } as React.CSSProperties
              }
              aria-label={view ? "PDF pages" : "Main navigation"}
            >
              {view ? (
                <>
                  <button
                    disabled={page <= 1}
                    onClick={() => setPage(page - 1)}
                  >
                    <ChevronLeft size={18} />
                    Previous
                  </button>
                  <span aria-live="polite" aria-atomic="true">
                    {page} / {total || "…"}
                  </span>
                  <button
                    disabled={page >= total}
                    onClick={() => setPage(page + 1)}
                  >
                    Next
                    <ChevronRight size={18} />
                  </button>
                </>
              ) : (
                <>
                  {tabs.includes(tab) && <i aria-hidden />}
                  {links.slice(0, 2)}
                  <button
                    className="addPdf"
                    aria-label="Open PDF"
                    onClick={() => choose("View PDF")}
                  >
                    <Plus />
                  </button>
                  {links.slice(2)}
                </>
              )}
            </nav>
          </IonFooter>
        )}
        <input
          hidden
          type="file"
          ref={picker}
          accept="application/pdf,.pdf"
          multiple={action === "Merge PDF"}
          onChange={(e) => {
            const list = Array.from(e.target.files || []);
            e.target.value = "";
            if (list.length)
              action ? setFiles((f) => [...f, ...list]) : open(list[0]);
          }}
        />
        {conversion && (
          <Convert
            returnFocus={dialogOpener.current}
            source={view}
            initial={conversion}
            entries={docs.flatMap((d) => (d.entry ? [d.entry] : []))}
            close={() => {
              convert("");
              dialogOpener.current = null;
            }}
            open={open}
          />
        )}
        {overlay && (
          <dialog
            ref={modal}
            aria-labelledby="action-title"
            className="shade"
            onCancel={(e) => {
              e.preventDefault();
              dismissOverlay();
            }}
            onClick={() => dismissOverlay()}
          >
            <section onClick={(e) => e.stopPropagation()}>
              <SheetHandle disabled={busy} close={dismissOverlay} />
              <button
                className="close"
                aria-label="Close"
                onClick={() => dismissOverlay()}
              >
                <X />
              </button>
              <h3 id="action-title" aria-live="polite">
                {error
                  ? "Cannot complete action"
                  : busy
                    ? "Preparing PDF…"
                    : selected?.name || action}
              </h3>
              {error ? (
                <p>{error}</p>
              ) : busy ? (
                <button onClick={reset}>Cancel</button>
              ) : selected ? (
                <>
                  {confirming ? (
                    <>
                      <p>
                        Remove this copy from OpenPDF? Your original file will
                        stay untouched.
                      </p>
                      <button onClick={() => manage(selected, true)}>
                        Confirm removal
                      </button>
                    </>
                  ) : (
                    <>
                      <button onClick={() => reopen(selected)}>Open PDF</button>
                      {selected.entry && (
                        <>
                          <input
                            aria-label="File name"
                            value={rename}
                            onChange={(e) => setRename(e.target.value)}
                            maxLength={120}
                          />
                          <button
                            disabled={
                              !rename.trim() ||
                              rename === selected.name ||
                              /[\\/]/.test(rename)
                            }
                            onClick={() => manage(selected, false)}
                          >
                            Rename
                          </button>
                        </>
                      )}
                      <button onClick={() => confirmRemove(true)}>
                        Remove from library
                      </button>
                    </>
                  )}
                </>
              ) : (
                <>
                  <p>
                    {action === "Merge PDF"
                      ? "Add at least two PDFs in the order you want."
                      : action === "Rotate PDF"
                        ? "Rotate all pages 90° clockwise."
                        : action === "Reverse PDF"
                          ? "Reverse the page order."
                          : "Enter page numbers separated by commas."}{" "}
                    Saves a new copy.
                  </p>
                  {files.map((f, i) => (
                    <button
                      key={i}
                      onClick={() => setFiles(files.filter((_, j) => i !== j))}
                    >
                      {f.name} <X size={16} />
                    </button>
                  ))}
                  {(!files.length || action === "Merge PDF") && (
                    <button onClick={() => picker.current?.click()}>
                      + Add PDF
                    </button>
                  )}
                  {action.includes("pages") && (
                    <input
                      aria-label="Pages"
                      value={pages}
                      onChange={(e) => setPages(e.target.value)}
                    />
                  )}
                  <button
                    className="primary"
                    disabled={files.length < (action === "Merge PDF" ? 2 : 1)}
                    onClick={() => run()}
                  >
                    {action}
                  </button>
                </>
              )}
            </section>
          </dialog>
        )}
      </IonPage>
    </IonApp>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
