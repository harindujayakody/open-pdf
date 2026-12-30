import { loadPdf } from "./render";
import Organizer from "./Organizer";
import { zero, type Margins } from "./pages";
import { Type, LayoutGrid } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { Minus, Plus, GalleryHorizontal, Maximize } from "lucide-react";

export function Sheet({
  doc,
  n,
  width,
  thumb = false,
  turn = 0,
  crop = zero,
}: {
  doc: PDFDocumentProxy;
  n: number;
  width: number;
  thumb?: boolean;
  turn?: number;
  crop?: Margins;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [visible, show] = useState(!thumb);
  const [failed, fail] = useState(false);
  useEffect(() => {
    if (!thumb) return;
    const observer = new IntersectionObserver(
      ([item]) => show(item.isIntersecting),
      { rootMargin: "100px" },
    );
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, [thumb]);
  useEffect(() => {
    const canvas = ref.current!;
    if (!visible) {
      canvas.width = 1;
      canvas.height = 1;
      return;
    }
    let stopped = false,
      cancel = () => {};
    async function paint() {
      const p = await doc.getPage(n);
      if (stopped) return;
      const rotation = (p.rotate + turn) % 360;
      const base = p.getViewport({ scale: 1, rotation });
      const scale = Math.min(
        (width * Math.min(devicePixelRatio, 2)) / base.width,
        Math.sqrt((thumb ? 180000 : 6000000) / (base.width * base.height)),
        4096 / Math.max(base.width, base.height),
      );
      const viewport = p.getViewport({ scale, rotation });
      const [t, r, b, l] = crop.map((v) => v / 100);
      canvas.width = viewport.width * (1 - l - r);
      canvas.height = viewport.height * (1 - t - b);
      const task = p.render({
        canvas,
        viewport,
        transform: [1, 0, 0, 1, -viewport.width * l, -viewport.height * t],
      });
      cancel = () => task.cancel();
      try {
        await task.promise;
      } finally {
        p.cleanup();
      }
    }
    fail(false);
    paint().catch(() => {
      if (!stopped) fail(true);
    });
    return () => {
      stopped = true;
      cancel();
      canvas.width = 0;
      canvas.height = 0;
    };
  }, [visible, width, n, doc, turn, crop]);
  return (
    <>
      <canvas ref={ref} aria-label={"PDF page " + n} style={{ width }} />
      {failed && <span>Page unavailable</span>}
    </>
  );
}
export default function Viewer({
  file,
  page,
  jump,
  loaded,
  fail,
  saved,
}: {
  file: File;
  page: number;
  jump: (p: number) => void;
  loaded: (n: number) => void;
  saved: () => Promise<void>;
  fail: (s: string) => void;
}) {
  const [reading, read] = useState(false);
  const [text, setText] = useState("");
  const [editing, edit] = useState(false);
  const [doc, setDoc] = useState<PDFDocumentProxy>();
  const [zoom, setZoom] = useState(100),
    [strip, toggle] = useState(true),
    [width, resize] = useState(350);
  const frame = useRef<HTMLDivElement>(null),
    rail = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let gone = false,
      destroy = () => {};
    async function load() {
      const task = await loadPdf(file);
      if (gone) {
        await task.destroy();
        return;
      }
      destroy = () => {
        void task.destroy();
      };
      const result = await task.promise;
      if (!gone) {
        setDoc(result);
        loaded(result.numPages);
      }
    }
    load().catch(() => {
      if (!gone)
        fail("Cannot preview this PDF. Try an unlocked, undamaged file.");
    });
    return () => {
      gone = true;
      destroy();
    };
  }, [file]);
  useEffect(() => {
    const observer = new ResizeObserver(([item]) =>
      resize(Math.min(900, item.contentRect.width)),
    );
    observer.observe(frame.current!);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    frame.current?.scrollTo(0, 0);
    rail.current
      ?.querySelector("[aria-current]")
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [page, doc, strip]);
  useEffect(() => {
    if (!doc || !reading) return;
    let active = true;
    setText("Reading…");
    doc
      .getPage(page)
      .then((p) => p.getTextContent())
      .then((data) => {
        if (active)
          setText(
            data.items
              .map((t) => ("str" in t ? t.str + (t.hasEOL ? "\n" : " ") : ""))
              .join("")
              .trim() || "No selectable text on this page.",
          );
      })
      .catch(() => {
        if (active) setText("Unable to read page text.");
      });
    return () => {
      active = false;
    };
  }, [reading, page, doc]);
  const first = Math.floor((page - 1) / 24) * 24;
  return (
    <div className="reader">
      {editing && doc && (
        <Organizer
          doc={doc}
          file={file}
          saved={saved}
          close={() => edit(false)}
        />
      )}
      <div className="controls">
        <button
          aria-label="Read page text"
          aria-pressed={reading}
          onClick={() => read(!reading)}
        >
          <Type size={18} />
        </button>
        <button
          className="organize"
          disabled={!doc}
          aria-label="Organize pages"
          onClick={() => edit(true)}
        >
          <LayoutGrid size={19} />
          Organize
        </button>
        <button
          aria-label="Page thumbnails"
          aria-pressed={strip}
          onClick={() => toggle(!strip)}
        >
          <GalleryHorizontal />
        </button>
        <button
          aria-label="Zoom out"
          disabled={zoom <= 50}
          onClick={() => setZoom(zoom - 25)}
        >
          <Minus />
        </button>
        <output>{zoom}%</output>
        <button
          aria-label="Zoom in"
          disabled={zoom >= 300}
          onClick={() => setZoom(zoom + 25)}
        >
          <Plus />
        </button>
        <button aria-label="Fit width" onClick={() => setZoom(100)}>
          <Maximize size={19} />
        </button>
      </div>
      <div
        ref={frame}
        className="paper"
        tabIndex={0}
        role="region"
        aria-label="Document page"
      >
        {doc ? (
          reading ? (
            <article
              key={page}
              style={{
                fontSize: zoom + "%",
                whiteSpace: "pre-wrap",
                overflowWrap: "anywhere",
                lineHeight: 1.7,
              }}
              aria-live="polite"
            >
              {text}
            </article>
          ) : (
            <Sheet key={page} doc={doc} n={page} width={(width * zoom) / 100} />
          )
        ) : (
          <p>Loading PDF…</p>
        )}
      </div>
      {strip && doc && (
        <div ref={rail} className="rail">
          {first > 0 && (
            <button
              aria-label="Previous thumbnail group"
              onClick={() => jump(first)}
            >
              ‹ {first}
            </button>
          )}
          {Array.from(
            { length: Math.min(24, doc.numPages - first) },
            (_, j) => j + first,
          ).map((i) => (
            <button
              key={i}
              aria-label={"Go to page " + (i + 1)}
              aria-current={page === i + 1 ? "page" : undefined}
              onClick={() => jump(i + 1)}
            >
              <Sheet doc={doc} n={i + 1} width={50} thumb />
              {i + 1}
            </button>
          ))}
          {first + 24 < doc.numPages && (
            <button
              aria-label="Next thumbnail group"
              onClick={() => jump(first + 25)}
            >
              {first + 25} ›
            </button>
          )}
        </div>
      )}
    </div>
  );
}
