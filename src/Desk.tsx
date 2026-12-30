import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, BookOpen, FolderOpen } from "lucide-react";
import { read, type Entry } from "./library";
import { loadPdf } from "./render";
export function Desk({
  entry,
  resume,
  browse,
}: {
  entry?: Entry;
  resume: () => void;
  browse: () => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [ready, set] = useState(false);
  const [total, count] = useState(entry?.count);
  const preview = entry && entry.size <= 12 * 1024 * 1024;
  const page = entry
    ? Number(localStorage.getItem("reading:" + entry.id)) || entry.page
    : 1;
  useEffect(() => {
    if (!preview) return;
    let gone = false,
      stop = () => {};
    async function paint(e: Entry) {
      const file = await read(e);
      if (gone) return;
      const task = await loadPdf(file);
      stop = () => {
        void task.destroy();
      };
      try {
        if (gone) {
          await task.destroy();
          return;
        }
        const doc = await task.promise;
        const p = await doc.getPage(page);
        if (gone) return;
        const box = p.getViewport({ scale: 1 });
        const viewport = p.getViewport({
          scale: 420 / Math.max(box.width, box.height),
        });
        const canvas = ref.current!;
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        await p.render({ canvas, viewport }).promise;
        if (!gone) {
          count(doc.numPages);
          set(true);
        }
      } finally {
        if (!gone) await task.destroy();
        stop = () => {};
      }
    }
    paint(entry).catch(() => {});
    return () => {
      gone = true;
      stop();
    };
  }, [entry?.id, page]);
  return (
    <button className="desk" onClick={entry ? resume : browse}>
      <span className="deskText">
        <small>
          {entry ? <BookOpen /> : <FolderOpen />}
          {entry ? "Continue reading" : "Your library"}
        </small>
        <strong>
          {entry ? entry.name.replace(/\.pdf$/i, "") : "Open a PDF"}
        </strong>
        <span>
          {entry
            ? "Page " + page + (total ? " of " + total : "")
            : "Browse files"}
          <ArrowUpRight size={17} />
        </span>
      </span>
      <span className="paperStack" aria-hidden>
        <span className="cover">
          <b>PDF</b>
          <i />
          {preview && <canvas ref={ref} hidden={!ready} />}
        </span>
      </span>
    </button>
  );
}\n