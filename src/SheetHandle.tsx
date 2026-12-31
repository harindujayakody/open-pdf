import { useRef } from "react";

/** A dedicated handle keeps scrolling and controls inside the sheet usable. */
export function SheetHandle({
  close,
  disabled = false,
}: {
  close: (startTransform?: string) => void;
  disabled?: boolean;
}) {
  const drag = useRef<{
    start: number;
    sheet: HTMLElement;
    expanded: boolean;
  } | null>(null);
  return (
    <button
      type="button"
      className="sheetHandle"
      aria-label="Drag sheet or close"
      disabled={disabled}
      onClick={(e) => {
        if (e.detail === 0) close();
      }}
      onPointerDown={(e) => {
        if (!matchMedia("(max-width: 600px)").matches) return;
        const sheet = e.currentTarget.parentElement!;
        drag.current = {
          start: e.clientY,
          sheet,
          expanded: sheet.classList.contains("sheetExpanded"),
        };
        e.currentTarget.setPointerCapture(e.pointerId);
        sheet.style.transition = "none";
      }}
      onPointerMove={(e) => {
        const state = drag.current;
        if (!state) return;
        const delta = e.clientY - state.start;
        state.sheet.style.transform = `translateY(${Math.max(0, delta)}px)`;
      }}
      onPointerUp={(e) => {
        const state = drag.current;
        if (!state) return;
        const delta = e.clientY - state.start;
        drag.current = null;
        state.sheet.style.transition = "";
        state.sheet.style.transform = "";
        if (delta < -45) state.sheet.classList.add("sheetExpanded");
        else if (delta > 65 && state.expanded)
          state.sheet.classList.remove("sheetExpanded");
        else if (delta > 65) close(`translateY(${delta}px)`);
      }}
      onPointerCancel={() => {
        if (drag.current) {
          drag.current.sheet.style.transform = "";
          drag.current.sheet.style.transition = "";
          drag.current = null;
        }
      }}
    >
      <span />
    </button>
  );
}
