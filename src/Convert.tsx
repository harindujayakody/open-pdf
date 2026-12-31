import { useState, useRef, useEffect } from "react";
import { X, Upload, ArrowUp, ArrowDown, Download } from "lucide-react";
import { renderImages, verify } from "./render";
import * as library from "./library";
import "./convert.css";
import { SheetHandle } from "./SheetHandle";
import { closeWithMotion } from "./closeMotion";
export const conversions = [
  "Compress PDF",
  "Size analysis",
  "Images to PDF",
  "PDF to JPG",
  "PDF to PNG",
];
const size = (bytes: number) =>
  bytes < 1024
    ? bytes + " B"
    : bytes < 1048576
      ? (bytes / 1024).toFixed(1) + " KB"
      : (bytes / 1048576).toFixed(2) + " MB";
function Preview({ file }: { file: File }) {
  const [url, set] = useState("");
  useEffect(() => {
    const src = URL.createObjectURL(file);
    set(src);
    return () => URL.revokeObjectURL(src);
  }, [file]);
  return <img src={url || undefined} alt="" />;
}
type Report = { sizes: Record<string, number>; count: number };
export default function Convert({
  initial,
  source,
  entries,
  close,
  open,
  returnFocus,
}: {
  initial: string;
  source?: File;
  entries: library.Entry[];
  close: () => void;
  open: (file: File) => void;
  returnFocus?: HTMLElement | null;
}) {
  const [tool, change] = useState(initial),
    [files, set] = useState<File[]>(source ? [source] : []);
  const [quality, q] = useState(0.75),
    [dpi, res] = useState(144),
    [range, pages] = useState("");
  const [report, analyze] = useState<Report>(),
    [result, finish] = useState<File>(),
    [notice, note] = useState(""),
    [progress, status] = useState("");
  const dialog = useRef<HTMLDialogElement>(null),
    picker = useRef<HTMLInputElement>(null);
  const work = useRef<Worker | null>(null),
    controller = useRef<AbortController | null>(null);
  const images = tool === "Images to PDF",
    compress = tool === "Compress PDF",
    output = tool.startsWith("PDF to"),
    file = files[0];
  function cancel() {
    work.current?.terminate();
    controller.current?.abort();
  }
  function dismiss(startTransform?: string) {
    cancel();
    closeWithMotion(dialog.current, close, startTransform);
  }
  useEffect(() => {
    const el = dialog.current!;
    const previous = returnFocus ?? document.activeElement;
    el.showModal();
    return () => {
      cancel();
      el.close();
      if (previous instanceof HTMLElement && previous.isConnected)
        previous.focus();
    };
  }, []);
  function clear() {
    analyze(undefined);
    finish(undefined);
    note("");
  }
  function move(i: number, j: number) {
    const next = [...files];
    [next[i], next[j]] = [next[j], next[i]];
    set(next);
    clear();
  }
  async function run() {
    clear();
    status("Processing…");
    const { signal } = (controller.current = new AbortController());
    try {
      if (output) {
        const image = await renderImages(
          file,
          range,
          tool === "PDF to JPG",
          dpi,
          signal,
          status,
        );
        if (!signal.aborted) finish(image);
        return;
      }
      const worker = (work.current = new Worker(
        new URL("./convert.worker.ts", import.meta.url),
        { type: "module" },
      ));
      const bytes = await new Promise<ArrayBuffer>((resolve, reject) => {
        worker.onerror = () =>
          reject(Error("Could not start the conversion worker."));
        worker.onmessage = ({ data }) => {
          if (data.error) reject(Error(data.error));
          if (data.progress) status(data.progress);
          if (data.sizes) analyze(data);
          if (data.done) resolve(data.bytes);
        };
        worker.postMessage({ files, tool, quality });
      });
      worker.terminate();
      if (!bytes) return;
      const copy = new File(
        [bytes],
        file.name.replace(/\.[^.]*$/, "") +
          (compress ? " - Compressed" : " - Images") +
          ".pdf",
        { type: "application/pdf" },
      );
      if (compress) {
        if (copy.size >= file.size) {
          note("No size reduction with this setting. Keep the original.");
          return;
        }
        status("Checking page geometry and selectable text…");
        await verify(file, copy, signal);
      }
      if (!signal.aborted) finish(copy);
    } catch (e) {
      if (!signal.aborted) note((e as Error).message);
    } finally {
      if (!signal.aborted) status("");
    }
  }
  return (
    <dialog
      className="convert"
      aria-label={tool}
      ref={dialog}
      onClick={(e) => {
        if (e.target !== e.currentTarget) return;
        const rect = e.currentTarget.getBoundingClientRect();
        if (
          e.clientX < rect.left ||
          e.clientX > rect.right ||
          e.clientY < rect.top ||
          e.clientY > rect.bottom
        )
          dismiss();
      }}
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
    >
      <SheetHandle disabled={!!progress} close={dismiss} />
      <div className="convertTitle">
        <h3>{tool}</h3>
        <button aria-label="Close tool" onClick={() => dismiss()}>
          <X />
        </button>
      </div>
      {source && (
        <select
          aria-label="PDF tool"
          value={tool}
          disabled={!!progress}
          onChange={(e) => {
            change(e.target.value);
            clear();
          }}
        >
          {conversions
            .filter((t) => t !== "Images to PDF")
            .map((t) => (
              <option key={t}>{t}</option>
            ))}
        </select>
      )}
      <input
        hidden
        ref={picker}
        type="file"
        multiple={images}
        accept={
          images
            ? "image/jpeg,image/png,.jpg,.jpeg,.png"
            : "application/pdf,.pdf"
        }
        onChange={(e) => {
          const list = Array.from(e.target.files || []);
          e.target.value = "";
          if (list.length) {
            set(images ? [...files, ...list] : list);
            clear();
          }
        }}
      />
      {!source && !progress && (
        <>
          <button className="browse" onClick={() => picker.current?.click()}>
            <Upload size={18} />
            {images ? "Add JPG or PNG" : file ? "Change PDF" : "Choose PDF"}
          </button>
          {!images && entries.length > 0 && (
            <select
              aria-label="Choose saved PDF"
              value=""
              onChange={async (e) => {
                const entry = entries.find((d) => d.id === e.target.value);
                if (!entry) return;
                clear();
                status("Opening…");
                try {
                  set([await library.read(entry)]);
                } catch {
                  note("Could not open saved file.");
                } finally {
                  status("");
                }
              }}
            >
              <option value="">Choose from Files</option>
              {entries.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </select>
          )}
        </>
      )}
      {images ? (
        <>
          <p>One page per image, in the order shown.</p>
          {files.map((f, i) => (
            <div className="photo" key={i}>
              <Preview file={f} />
              <strong>{f.name}</strong>
              <button
                disabled={!!progress || !i}
                aria-label={"Move up " + f.name}
                onClick={() => move(i, i - 1)}
              >
                <ArrowUp size={18} />
              </button>
              <button
                disabled={!!progress || i === files.length - 1}
                aria-label={"Move down " + f.name}
                onClick={() => move(i, i + 1)}
              >
                <ArrowDown size={18} />
              </button>
              <button
                disabled={!!progress}
                aria-label={"Remove " + f.name}
                onClick={() => {
                  set(files.filter((_, j) => j !== i));
                  clear();
                }}
              >
                <X size={17} />
              </button>
            </div>
          ))}
        </>
      ) : (
        file && (
          <p>
            {file.name} · {size(file.size)}
          </p>
        )
      )}
      {compress && (
        <>
          <label>
            Compression
            <select
              value={quality}
              disabled={!!progress}
              onChange={(e) => {
                q(+e.target.value);
                clear();
              }}
            >
              <option value={0}>Lossless</option>
              <option value={0.75}>Balanced</option>
              <option value={0.48}>Smaller file</option>
            </select>
          </label>
          <p>
            Balanced and Smaller file recompress eligible JPEGs. Text and vector
            graphics stay intact.
          </p>
        </>
      )}
      {output && (
        <>
          <label>
            Pages
            <input
              disabled={!!progress}
              placeholder="All pages, or 1–3, 5"
              value={range}
              onChange={(e) => {
                pages(e.target.value.replace(/–/g, "-"));
                clear();
              }}
            />
          </label>
          <label>
            Resolution
            <select
              value={dpi}
              disabled={!!progress}
              onChange={(e) => {
                res(+e.target.value);
                clear();
              }}
            >
              {[72, 144, 300].map((v) => (
                <option key={v} value={v}>
                  {v} DPI
                </option>
              ))}
            </select>
          </label>
          <p>Multiple pages download together as a ZIP file.</p>
        </>
      )}
      {!progress && file && !result && (
        <button className="primary" onClick={run}>
          {images
            ? "Create PDF"
            : compress
              ? "Compress"
              : output
                ? "Export pages"
                : "Analyze size"}
        </button>
      )}
      {progress && (
        <>
          <p role="status">{progress}</p>
          <button onClick={close}>Cancel</button>
        </>
      )}
      {report && (
        <div className="report">
          <strong>
            {report.count} {report.count === 1 ? "page" : "pages"} ·{" "}
            {file.size.toLocaleString()} bytes
          </strong>
          {Object.entries(report.sizes).map(([label, bytes]) => (
            <div key={label}>
              <div>
                {label}
                <b>
                  {size(bytes)} · {Math.round((bytes / file.size) * 100)}%
                </b>
              </div>
              <progress value={bytes} max={file.size} />
            </div>
          ))}
          <small>
            Estimated from stored streams. Shared resources count once.
            Remaining bytes include dictionaries, file headers and revision
            data.
          </small>
        </div>
      )}
      {notice && <p role="status">{notice}</p>}
      {result && (
        <div className="ready">
          <strong>
            {compress
              ? "Reduced by " +
                (100 - (result.size / file.size) * 100).toFixed(1) +
                "% · Text checked"
              : result.name}
          </strong>
          <p>{size(result.size)}</p>
          {output ? (
            <button
              className="primary"
              onClick={async () => {
                status("Saving…");
                try {
                  await library.download(result);
                } catch (e) {
                  if (!/cancel/i.test(String(e)))
                    note("Export failed. Please try again.");
                } finally {
                  status("");
                }
              }}
              disabled={!!progress}
            >
              <Download size={18} />
              Save {result.name.split(".").pop()?.toUpperCase()}
            </button>
          ) : (
            <button className="primary" onClick={() => open(result)}>
              Save to Files and open
            </button>
          )}
        </div>
      )}
    </dialog>
  );
}
