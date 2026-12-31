import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  arrayMove,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Check,
  GripHorizontal,
  Undo2,
  RotateCw,
  Crop,
  Trash2,
  Scissors,
  CopyPlus,
  X,
} from "lucide-react";
import { Sheet } from "./Viewer";
import { rotate, zero, type Edit, type Margins } from "./pages";
import * as library from "./library";
import "./organizer.css";
import { SheetHandle } from "./SheetHandle";
import { closeWithMotion } from "./closeMotion";

function Tile({
  doc,
  item,
  index,
  selected,
  toggle,
}: {
  doc: PDFDocumentProxy;
  item: Edit;
  index: number;
  selected: boolean;
  toggle: () => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.n });
  return (
    <div
      ref={setNodeRef}
      className={"tile" + (selected ? " chosen" : "")}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        zIndex: isDragging ? 3 : 0,
      }}
    >
      <button
        className="pick"
        aria-label={"Select original page " + item.n}
        aria-pressed={selected}
        onClick={toggle}
      >
        <Sheet
          doc={doc}
          n={item.n}
          turn={item.turn}
          crop={item.crop}
          width={180}
          thumb
        />
        <span>{selected ? <Check size={15} /> : null}</span>
      </button>
      <div className="position">
        {index + 1}
        <small>From {item.n}</small>
        <button
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          aria-label={"Move original page " + item.n}
        >
          <GripHorizontal size={22} />
        </button>
      </div>
    </div>
  );
}
type State = { pages: Edit[]; selection: number[] };
export default function Organizer({
  doc,
  file,
  saved,
  close,
}: {
  doc: PDFDocumentProxy;
  file: File;
  saved: () => Promise<void>;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [{ pages, selection }, update] = useState<State>(() => ({
    pages: Array.from({ length: doc.numPages }, (_, i) => ({
      n: i + 1,
      turn: 0,
      crop: zero,
    })),
    selection: [],
  }));
  const [history, setHistory] = useState<State[]>([]);
  const [panel, setPanel] = useState(""),
    [message, notify] = useState(""),
    [crop, setCrop] = useState<Margins>(zero);
  const [busy, setBusy] = useState(false),
    [baseline, setBaseline] = useState(pages);
  useEffect(() => {
    if (!panel) return;
    const previous = document.activeElement;
    return () => {
      if (previous instanceof HTMLElement && previous.isConnected)
        previous.focus();
    };
  }, [panel]);
  const dirty = pages !== baseline;
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );
  useEffect(() => {
    const el = dialog.current!;
    const previous = document.activeElement;
    el.showModal();
    return () => {
      el.close();
      if (previous instanceof HTMLElement && previous.isConnected)
        previous.focus();
    };
  }, []);
  const selected = new Set(selection);
  const picked = pages.filter((p) => selected.has(p.n));
  const all = selection.length === pages.length;
  const cuts = pages.slice(0, -1).filter((p) => selected.has(p.n)).length;
  function exit() {
    if (busy) return;
    if (panel) dismissPanel();
    else if (dirty) setPanel("Discard edits?");
    else closeWithMotion(dialog.current, close);
  }
  function dismissPanel(startTransform?: string) {
    closeWithMotion(
      dialog.current?.querySelector(".shade section") ?? null,
      () => setPanel(""),
      startTransform,
    );
  }
  function commit(next: Edit[], keep = selection) {
    const apply = () => {
      setHistory((h) => [...h.slice(-49), { pages, selection }]);
      update({ pages: next, selection: keep });
      notify("");
      setPanel("");
    };
    if (panel)
      closeWithMotion(
        dialog.current?.querySelector(".shade section") ?? null,
        apply,
      );
    else apply();
  }
  function undo() {
    const prev = history.at(-1);
    if (!prev) return;
    update(prev);
    setHistory(history.slice(0, -1));
    notify("");
  }
  function change(fn: (p: Edit) => Edit) {
    commit(pages.map((p) => (selected.has(p.n) ? fn(p) : p)));
  }
  function select(ids: number[]) {
    update({ pages, selection: ids });
    notify("");
  }
  function exportPages(mode: string) {
    closeWithMotion(
      dialog.current?.querySelector(".shade section") ?? null,
      () => startExportPages(mode),
    );
  }
  function startExportPages(mode: string) {
    const groups: Edit[][] = [[]];
    for (const p of pages) {
      if (mode === "Extract" && !selected.has(p.n)) continue;
      groups.at(-1)!.push(p);
      if (mode === "Split" && selected.has(p.n) && p !== pages.at(-1))
        groups.push([]);
    }
    const worker = new Worker(
      new URL("./organize.worker.ts", import.meta.url),
      { type: "module" },
    );
    const written: library.Entry[] = [];
    const controller = new AbortController();
    setBusy(true);
    setPanel("");
    notify("Saving to Files…");
    async function failed(text: string) {
      worker.terminate();
      await Promise.allSettled(written.map((e) => library.remove(e.id)));
      await saved().catch(() => {});
      setBusy(false);
      notify(text);
    }
    worker.onerror = () => void failed("Unable to start PDF processing.");
    // Persist one output at a time, in the same order as the worker messages.
    let queue = Promise.resolve();
    worker.onmessage = ({ data }) => {
      queue = queue
        .then(async () => {
          if (controller.signal.aborted) return;
          if (data.error) throw Error(data.error);
          const suffix =
            mode === "Split"
              ? "Part " + (written.length + 1)
              : mode === "Extract"
                ? "Extract"
                : "Edited";
          const name =
            file.name.replace(/\.pdf$/i, "") + " - " + suffix + ".pdf";
          const result = new File([data.bytes], name, {
            type: "application/pdf",
          });
          written.push(await library.store(result, controller.signal));
          if (written.length === groups.length) {
            worker.terminate();
            await saved();
            setBusy(false);
            if (mode !== "Extract" || all) setBaseline(pages);
            notify(
              groups.length === 1
                ? "Saved to Files: " + name
                : "Saved " + groups.length + " PDFs to Files.",
            );
          }
        })
        .catch(async (e) => {
          controller.abort();
          await failed(
            e.message?.startsWith("Cannot edit")
              ? e.message
              : "Unable to save copies. Check available space.",
          );
        });
    };
    worker.postMessage({ file, groups });
  }
  return (
    <dialog
      aria-label="Organize pages"
      className="organizer"
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault();
        exit();
      }}
    >
      <div className="workspace" inert={!!panel || busy}>
        <div className="orgTop">
          <button aria-label="Close organizer" onClick={exit}>
            <X />
          </button>
          <strong>Organize pages</strong>
          <button aria-label="Undo" disabled={!history.length} onClick={undo}>
            <Undo2 size={21} />
          </button>
          <button className="primary" onClick={() => setPanel("Save copy")}>
            Save copy
          </button>
        </div>
        <div className="orgInfo">
          <span>
            {selection.length
              ? selection.length + " selected"
              : pages.length + " pages"}
          </span>
          <button onClick={() => select(all ? [] : pages.map((p) => p.n))}>
            {all ? "Clear selection" : "Select all"}
          </button>
        </div>
        <div className="tiles">
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={({ active, over }) => {
              if (over && active.id !== over.id)
                commit(
                  arrayMove(
                    pages,
                    pages.findIndex((p) => p.n === active.id),
                    pages.findIndex((p) => p.n === over.id),
                  ),
                );
            }}
          >
            <SortableContext
              items={pages.map((p) => p.n)}
              strategy={rectSortingStrategy}
            >
              {pages.map((item, index) => (
                <Tile
                  key={item.n}
                  {...{ doc, item, index }}
                  selected={selected.has(item.n)}
                  toggle={() =>
                    select(
                      selected.has(item.n)
                        ? selection.filter((n) => n !== item.n)
                        : [...selection, item.n],
                    )
                  }
                />
              ))}
            </SortableContext>
          </DndContext>
        </div>
        <div role="status" className="orgNotice">
          {message ||
            (selection.length
              ? "Split after selected pages, except the last page."
              : "Tap pages to select. Drag a grip to reorder.")}
        </div>
        <div className="orgActions">
          {[RotateCw, Crop, Trash2, Scissors, CopyPlus].map((Icon, i) => {
            const label = ["Rotate", "Crop", "Delete", "Split", "Extract"][i];
            return (
              <button
                key={label}
                disabled={
                  !selection.length || (i === 2 && all) || (i === 3 && !cuts)
                }
                onClick={() => {
                  if (i === 0)
                    change((p) => ({
                      ...p,
                      turn: (p.turn + 90) % 360,
                      crop: rotate(p.crop),
                    }));
                  else if (i === 2)
                    commit(
                      pages.filter((p) => !selected.has(p.n)),
                      [],
                    );
                  else {
                    if (i === 1) setCrop(picked[0].crop);
                    setPanel(label);
                  }
                }}
              >
                <Icon size={21} />
                {label}
              </button>
            );
          })}
        </div>
      </div>
      {(panel || busy) && (
        <div className="shade">
          <section>
            <SheetHandle disabled={busy} close={dismissPanel} />
            <h3>{busy ? "Saving…" : panel}</h3>
            {!busy && (
              <>
                {panel === "Crop" ? (
                  <>
                    <div className="cropPreview">
                      <Sheet
                        doc={doc}
                        n={picked[0].n}
                        turn={picked[0].turn}
                        crop={crop}
                        width={240}
                      />
                    </div>
                    {["Top", "Right", "Bottom", "Left"].map((side, i) => (
                      <label key={side}>
                        {side}
                        <input
                          type="range"
                          min={0}
                          max={45}
                          value={crop[i]}
                          onChange={(e) => {
                            const next: Margins = [...crop];
                            next[i] = Number(e.target.value);
                            setCrop(next);
                          }}
                        />
                        {crop[i]}%
                      </label>
                    ))}
                    <p>
                      Applies to {selection.length} selected. Cropping hides
                      content without redacting it.
                    </p>
                    <button
                      className="primary"
                      onClick={() => change((p) => ({ ...p, crop }))}
                    >
                      Apply crop
                    </button>
                  </>
                ) : panel === "Discard edits?" ? (
                  <button
                    className="primary"
                    onClick={() => closeWithMotion(dialog.current, close)}
                  >
                    Discard changes
                  </button>
                ) : (
                  <>
                    <p>
                      {panel === "Split"
                        ? "Split after positions " +
                          pages
                            .flatMap((p, i) =>
                              selected.has(p.n) && i < pages.length - 1
                                ? [i + 1]
                                : [],
                            )
                            .join(", ") +
                          ". Save " +
                          (cuts + 1) +
                          " PDFs to Files."
                        : panel === "Extract"
                          ? "Save " +
                            selection.length +
                            " selected pages in their current order to Files."
                          : "Save all " +
                            pages.length +
                            " pages as a new PDF in Files."}
                    </p>
                    <p>
                      The original stays unchanged. Forms, bookmarks and digital
                      signatures may be lost in copies.
                    </p>
                    <button
                      className="primary"
                      onClick={() => exportPages(panel)}
                    >
                      Save to Files
                    </button>
                  </>
                )}
                <button onClick={() => dismissPanel()}>Cancel</button>
              </>
            )}
          </section>
        </div>
      )}
    </dialog>
  );
}
