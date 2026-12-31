import { useEffect, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { DocumentScanner } from "@capgo/capacitor-document-scanner";
import { ScanLine, FileUp } from "lucide-react";
import { loadPdf } from "./render";

type Field = {
  page: number;
  x: number;
  y: number;
  w: number;
  h: number;
  original: string;
  value: string;
  name?: string;
  angle: number;
  px: number;
  py: number;
  width: number;
  height: number;
};
async function capture() {
  const { scannedImages } = await DocumentScanner.scanDocument({
    croppedImageQuality: 90,
    maxNumDocuments: 24,
  });
  if (!scannedImages?.length) return;
  return makeScan(scannedImages);
}
async function makeScan(images: (string | File)[]) {
  const { PDFDocument } = await import("@cantoo/pdf-lib");
  const pdf = await PDFDocument.create();
  for (const path of images) {
    let bytes: Uint8Array;
    if (typeof path === "string") {
      const url = Capacitor.convertFileSrc(
        path.startsWith("/") ? "file://" + path : path,
      );
      bytes = new Uint8Array(await (await fetch(url)).arrayBuffer());
    } else {
      // Decode EXIF orientation and bound the size of full-resolution camera photos.
      const bitmap = await createImageBitmap(path);
      const scale = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      try {
        canvas
          .getContext("2d")!
          .drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      } finally {
        bitmap.close();
      }
      const photo = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", 0.92),
      );
      canvas.width = 0;
      if (!photo) throw Error("Could not encode photo");
      bytes = new Uint8Array(await photo.arrayBuffer());
    }
    const image =
      bytes[0] === 137 ? await pdf.embedPng(bytes) : await pdf.embedJpg(bytes);
    const { width, height } = image.scale(
      842 / Math.max(image.width, image.height),
    );
    pdf.addPage([width, height]).drawImage(image, { width, height });
  }
  return new File(
    [(await pdf.save()).slice()],
    "Scan " + new Date().toISOString().slice(0, 10) + ".pdf",
    { type: "application/pdf" },
  );
}
export default function Studio({
  source,
  initialPage = 1,
  scan,
  open,
}: {
  source?: File;
  initialPage?: number;
  scan: boolean;
  open: (file: File) => void;
}) {
  const [file, setFile] = useState(source),
    [page, go] = useState(source ? initialPage : 1),
    [count, total] = useState(0);
  const [fields, set] = useState<Field[]>([]),
    [active, pick] = useState<Field>(),
    [busy, status] = useState(""),
    [error, fail] = useState("");
  const [manual, fallback] = useState(false);
  const [photos, collect] = useState<File[]>([]);
  const cameraInput = useRef<HTMLInputElement>(null);
  async function usePhotos() {
    status("Preparing pages…");
    fail("");
    try {
      setFile(await makeScan(photos));
      collect([]);
    } catch {
      fail("Could not open the photos. Remove the last page and try again.");
    } finally {
      status("");
    }
  }
  const canvas = useRef<HTMLCanvasElement>(null),
    upload = useRef<HTMLInputElement>(null),
    started = useRef(false);
  const edits = useRef(new Map<string, Field>());
  const key = (f: Field) =>
    f.name ? "form:" + f.name : [f.page, f.x, f.y].join("/");
  const point = useRef<((x: number, y: number) => Field) | undefined>(
    undefined,
  );
  async function camera() {
    if (manual) {
      cameraInput.current?.click();
      return;
    }
    if (!Capacitor.isNativePlatform()) {
      fallback(true);
      fail(
        "Automatic camera scanning is available in the Android and iOS apps. You can open a PDF here.",
      );
      return;
    }
    status("Opening camera…");
    fail("");
    try {
      const result = await capture();
      if (result) setFile(result);
    } catch {
      fallback(true);
      fail(
        "Automatic scanning is unavailable here. Use the camera and frame each page manually.",
      );
    } finally {
      status("");
    }
  }
  useEffect(() => {
    if (scan && !started.current) {
      started.current = true;
      void camera();
    }
  }, []);
  useEffect(() => {
    if (!file) return;
    let stopped = false,
      release = () => {},
      stopOCR = () => {};
    status("Finding text fields…");
    fail("");
    set([]);
    pick(undefined);
    point.current = undefined;
    async function detect(input: File) {
      const task = await loadPdf(input);
      release = () => {
        void task.destroy();
      };
      if (stopped) return release();
      const doc = await task.promise;
      if (stopped) return;
      total(doc.numPages);
      const p = await doc.getPage(page);
      const base = p.getViewport({ scale: 1 }),
        v = p.getViewport({ scale: 1800 / Math.max(base.width, base.height) });
      if (stopped) return;
      const c = canvas.current!;
      c.width = Math.ceil(v.width);
      c.height = Math.ceil(v.height);
      await p.render({ canvas: c, viewport: v, background: "white" }).promise;
      if (stopped) return;
      function box(
        x: number,
        y: number,
        w: number,
        h: number,
        original = "",
        name?: string,
      ): Field {
        const [px, py] = v.convertToPdfPoint(x, y + h);
        const f = {
          x: x / v.width,
          y: y / v.height,
          w: w / v.width,
          h: h / v.height,
          px,
          py,
          width: w / v.scale,
          height: h / v.scale,
          page,
          original,
          value: original,
          name,
          angle: v.rotation,
        };
        return { ...f, value: edits.current.get(key(f))?.value ?? original };
      }
      point.current = (x, y) =>
        box(
          Math.min(x, 0.69) * v.width,
          Math.min(y, 0.96) * v.height,
          0.3 * v.width,
          0.028 * v.height,
        );
      const found: Field[] = [];
      for (const a of await p.getAnnotations()) {
        if (a.fieldType !== "Tx" || a.readOnly || a.password || !a.fieldName)
          continue;
        const [x, y] = v.convertToViewportPoint(a.rect[0], a.rect[1]),
          [r, b] = v.convertToViewportPoint(a.rect[2], a.rect[3]);
        found.push(
          box(
            Math.min(x, r),
            Math.min(y, b),
            Math.abs(x - r),
            Math.abs(y - b),
            String(a.fieldValue ?? ""),
            a.fieldName,
          ),
        );
      }
      if (!found.length) {
        for (const t of (await p.getTextContent()).items) {
          if (!("str" in t) || !t.str.trim()) continue;
          const [x, b] = v.convertToViewportPoint(
            t.transform[4],
            t.transform[5],
          );
          const h = t.height * v.scale;
          if (h > 0 && t.width > 0)
            found.push(box(x, b - h * 0.85, t.width * v.scale, h, t.str));
        }
      }
      if (stopped) return;
      if (!found.length) {
        status("Reading scanned text in English…");
        const { createWorker } = await import("tesseract.js");
        const root = new URL("/pdf-assets/", document.baseURI).href;
        // A language-load failure can leave createWorker pending. Surface it so
        // users can still place text manually or save the original scan.
        const worker = await new Promise<
          Awaited<ReturnType<typeof createWorker>>
        >((resolve, reject) => {
          let timedOut = false;
          const timer = window.setTimeout(() => {
            timedOut = true;
            reject(Error("OCR timed out"));
          }, 30000);
          const failed = (reason: unknown) => {
            clearTimeout(timer);
            reject(reason);
          };
          createWorker("eng", 1, {
            gzip: false,
            errorHandler: failed,
            workerPath: root + "worker.min.js",
            corePath: root + "tesseract-core-lstm.wasm.js",
            langPath: root,
            workerBlobURL: false,
          }).then((w) => {
            clearTimeout(timer);
            if (timedOut) return void w.terminate();
            resolve(w);
          }, failed);
        });
        stopOCR = () => {
          void worker.terminate();
        };
        if (stopped) return stopOCR();
        try {
          const { data } = await worker.recognize(c, {}, { blocks: true });
          for (const block of data.blocks ?? [])
            for (const paragraph of block.paragraphs)
              for (const line of paragraph.lines) {
                const { x0, y0, x1, y1 } = line.bbox;
                // Reject textures and whole-page shapes mistaken for text.
                if (
                  line.confidence < 60 ||
                  !/[a-z0-9]/i.test(line.text) ||
                  y1 - y0 > c.height * 0.25 ||
                  x1 <= x0 ||
                  y1 <= y0
                ) continue;
                found.push(box(x0, y0, x1 - x0, y1 - y0, line.text.trim()));
              }
        } finally {
          stopOCR();
          stopOCR = () => {};
        }
      }
      if (!stopped)
        set([
          ...found,
          ...Array.from(edits.current.values()).filter(
            (f) => f.page === page && !f.original && !f.name,
          ),
        ]);
    }
    detect(file)
      .catch(() => {
        if (!stopped)
          fail(
            "Could not detect text. Check the PDF or tap the page to add text.",
          );
      })
      .finally(() => {
        if (!stopped) status("");
        release();
      });
    return () => {
      stopped = true;
      release();
      stopOCR();
    };
  }, [file, page]);
  async function save() {
    if (!file) return;
    if (!edits.current.size) return open(file);
    status("Saving copy…");
    fail("");
    try {
      const { PDFDocument, StandardFonts, rgb, degrees } =
        await import("@cantoo/pdf-lib");
      const pdf = await PDFDocument.load(await file.arrayBuffer());
      const font = await pdf.embedFont(StandardFonts.Helvetica);
      for (const f of edits.current.values()) {
        if (f.name) {
          pdf.getForm().getTextField(f.name).setText(f.value);
          continue;
        }
        const p = pdf.getPage(f.page - 1),
          pos = { x: f.px, y: f.py, rotate: degrees(f.angle) };
        if (f.original)
          p.drawRectangle({
            ...pos,
            width: f.width,
            height: f.height,
            color: rgb(1, 1, 1),
          });
        if (f.value)
          p.drawText(f.value, {
            ...pos,
            font,
            size: Math.min(
              f.height * 0.85,
              f.width / font.widthOfTextAtSize(f.value, 1),
            ),
          });
      }
      open(
        new File(
          [(await pdf.save()).slice()],
          file.name.replace(/\.pdf$/i, " - edited.pdf"),
          { type: "application/pdf" },
        ),
      );
    } catch {
      fail(
        "Could not save. Check field lengths and use Latin characters in editable text.",
      );
    } finally {
      status("");
    }
  }
  const change = (value: string) => {
    if (!active) return;
    const next = { ...active, value };
    if (value === active.original) edits.current.delete(key(next));
    else edits.current.set(key(next), next);
    set(fields.map((f) => (key(f) === key(next) ? { ...f, value } : f)));
    pick(next);
  };
  return (
    <>
      <div className="studioBar">
        {!file ? (
          <>
            <button onClick={() => upload.current?.click()} disabled={!!busy}>
              <FileUp />
              Open PDF
            </button>
            <input
              hidden
              ref={upload}
              type="file"
              accept="application/pdf"
              onChange={(e) => setFile(e.target.files?.[0])}
            />
            <button disabled={!!busy} onClick={camera}>
              <ScanLine />
              {manual ? (photos.length ? "Add page" : "Take photo") : "Scan"}
            </button>
          </>
        ) : (
          <>
            <button
              disabled={!!busy || page === 1}
              onClick={() => go(page - 1)}
            >
              Prev
            </button>
            {page} / {count || "…"}
            <button
              disabled={!!busy || page >= count}
              onClick={() => go(page + 1)}
            >
              Next
            </button>
            <button
              className="primary"
              disabled={!!busy || !count}
              onClick={save}
            >
              Save copy
            </button>
          </>
        )}
      </div>
      {manual && !file && (
        <>
          <input
            hidden
            type="file"
            accept="image/*"
            capture="environment"
            ref={cameraInput}
            onChange={(e) => {
              const photo = e.target.files?.[0];
              e.target.value = "";
              if (photo) {
                fail("");
                collect((list) => [...list, photo]);
              }
            }}
          />
          {photos.length > 0 && (
            <div className="studioBar">
              <span>
                {photos.length} {photos.length === 1 ? "page" : "pages"}
              </span>
              <button
                disabled={!!busy}
                onClick={() => collect(photos.slice(0, -1))}
              >
                Undo
              </button>
              <button disabled={!!busy} className="primary" onClick={usePhotos}>
                Edit scan
              </button>
            </div>
          )}
        </>
      )}
      {busy && <p role="status">{busy}</p>}
      {error && <p role="alert">{error}</p>}
      {!file ? (
        <p>Select a PDF or scan paper pages to find editable text.</p>
      ) : (
        <>
          {active ? (
            <div className="fieldEdit">
              <input
                autoFocus
                aria-label={active.name || "Edit text"}
                value={active.value}
                onChange={(e) => change(e.target.value)}
              />
              <button onClick={() => change(active.original)}>Undo</button>
              <button onClick={() => pick(undefined)}>Done</button>
            </div>
          ) : (
            <p>
              {fields.length} fields · Tap a box to edit or a blank area to add
              text.
            </p>
          )}
          <div
            className="pageSheet"
            onClick={(e) => {
              if (!point.current || busy) return;
              const r = e.currentTarget.getBoundingClientRect();
              const f = point.current(
                (e.clientX - r.left) / r.width,
                (e.clientY - r.top) / r.height,
              );
              set([...fields, f]);
              pick(f);
            }}
          >
            <canvas ref={canvas} />
            {!busy &&
              fields.map((f, i) => (
                <button
                  key={i}
                  aria-label={f.name || f.value || "New text"}
                  style={{
                    left: f.x * 100 + "%",
                    top: f.y * 100 + "%",
                    width: f.w * 100 + "%",
                    height: f.h * 100 + "%",
                    fontSize: f.h * 77 + "cqw",
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    pick(f);
                  }}
                >
                  {f.value !== f.original && <span>{f.value}</span>}
                </button>
              ))}
          </div>
          <p>
            Form fields update directly. Other edits cover the original with a
            white box. The underlying text or image remains recoverable. Never
            use this for redaction.
          </p>
        </>
      )}
    </>
  );
}
