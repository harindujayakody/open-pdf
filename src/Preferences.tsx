import { useEffect, useRef, useState } from "react";
import {
  Check,
  HardDrive,
  Trash2,
  ShieldCheck,
  Clock3,
  ChevronRight,
  TriangleAlert,
} from "lucide-react";
import { Button } from "./components/ui/button";
import { clearData, type Entry } from "./library";
import { closeWithMotion } from "./closeMotion";

export function formatSize(bytes: number) {
  return bytes === 0
    ? "0 KB"
    : bytes < 1048576
      ? Math.ceil(bytes / 1024) + " KB"
      : (bytes / 1048576).toFixed(1) + " MB";
}
export function Preferences({
  theme,
  change,
  entries,
  events,
  cleared,
}: {
  theme: string;
  change: (t: string) => void;
  entries: Entry[];
  events: number;
  cleared: () => Promise<void>;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  const [pending, setPending] = useState(false),
    [notice, setNotice] = useState("");
  const count = entries.length;
  const size = formatSize(entries.reduce((sum, e) => sum + e.size, 0));
  function dismiss() {
    const el = modal.current;
    closeWithMotion(el, () => el?.close());
  }
  useEffect(() => {
    const back = (e: Event) => {
      if (modal.current?.open)
        (e as CustomEvent).detail.register(200, () => {
          if (!pending) dismiss();
        });
    };
    document.addEventListener("ionBackButton", back);
    return () => document.removeEventListener("ionBackButton", back);
  }, [pending]);
  async function erase() {
    setPending(true);
    try {
      await clearData();
      await cleared();
      setNotice("Local data cleared. Your appearance preference is unchanged.");
    } catch {
      setNotice("Some local data could not be removed. Please try again.");
    } finally {
      setPending(false);
      dismiss();
    }
  }
  return (
    <div className="settingsPage">
      <h2>Appearance</h2>
      <div className="swatches">
        {["System", "Light", "Dark"].map((t) => (
          <button key={t} aria-pressed={theme === t} onClick={() => change(t)}>
            <span aria-hidden className={"mock " + t}>
              <i />
              <b />
              <em />
              <em />
            </span>
            <span>
              {t}
              {theme === t && <Check size={15} />}
            </span>
          </button>
        ))}
      </div>
      <h2>On this device</h2>
      <section className="settingsPanel">
        <div>
          <HardDrive />
          <span>
            Saved PDFs
            <small>
              {count} {count === 1 ? "document" : "documents"}
            </small>
          </span>
          <b>{size}</b>
        </div>
        <div>
          <Clock3 />
          <span>Reading activity</span>
          <b>{events}</b>
        </div>
        <button
          onClick={() => {
            setNotice("");
            modal.current?.showModal();
          }}
        >
          <Trash2 />
          Clear data
          <ChevronRight />
        </button>
      </section>
      {notice && <p role="status">{notice}</p>}
      <div className="explain">
        <ShieldCheck />
        <span>
          Private by design
          <small>
            OpenPDF processes PDFs on your device. Save a copy outside the app
            before clearing data.
          </small>
        </span>
      </div>
      <dialog
        className="erase"
        aria-labelledby="clearTitle"
        ref={modal}
        onCancel={(e) => {
          e.preventDefault();
          if (!pending) dismiss();
        }}
      >
        <TriangleAlert />
        <h3 id="clearTitle">Clear OpenPDF data?</h3>
        <p>
          This permanently removes {count} saved {count === 1 ? "PDF" : "PDFs"}{" "}
          ({size}), reading positions, activity and temporary exports. Files
          saved outside OpenPDF and your theme are kept.
        </p>
        <Button variant="outline" disabled={pending} onClick={dismiss}>
          Cancel
        </Button>
        <Button variant="destructive" disabled={pending} onClick={erase}>
          {pending ? "Clearing…" : "Delete local data"}
        </Button>
      </dialog>
    </div>
  );
}
