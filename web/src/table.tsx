import { useCallback, useRef } from "react";

// useResizableColumns attaches drag handles to a table's <th> elements and
// persists the chosen widths under a localStorage key.
export function useResizableColumns(key: string) {
  const ref = useRef<HTMLTableElement | null>(null);

  const setTable = useCallback(
    (el: HTMLTableElement | null) => {
      ref.current = el;
      if (!el) return;
      const ths = Array.from(el.querySelectorAll<HTMLTableCellElement>("thead th"));
      let saved: number[] = [];
      try {
        saved = JSON.parse(localStorage.getItem("cols:" + key) || "[]");
      } catch {
        saved = [];
      }
      ths.forEach((th, i) => {
        if (saved[i]) th.style.width = saved[i] + "px";
        if (th.querySelector(".col-resizer")) return;
        if (i === ths.length - 1) return; // last col flexes
        const handle = document.createElement("span");
        handle.className = "col-resizer";
        th.appendChild(handle);
        handle.addEventListener("pointerdown", (e) => {
          e.preventDefault();
          const startX = e.clientX;
          const startW = th.getBoundingClientRect().width;
          const move = (ev: PointerEvent) => {
            const w = Math.max(64, startW + ev.clientX - startX);
            th.style.width = w + "px";
          };
          const up = () => {
            document.removeEventListener("pointermove", move);
            document.removeEventListener("pointerup", up);
            const widths = ths.map((t) => Math.round(t.getBoundingClientRect().width));
            localStorage.setItem("cols:" + key, JSON.stringify(widths));
          };
          document.addEventListener("pointermove", move);
          document.addEventListener("pointerup", up);
        });
      });
    },
    [key]
  );

  return setTable;
}
