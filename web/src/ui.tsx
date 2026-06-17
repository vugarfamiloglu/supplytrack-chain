import { useEffect, useRef, useState } from "react";

/* ------------------------------------------------------------------ icons */

const PATHS: Record<string, string> = {
  dashboard: "M3 13h8V3H3v10Zm0 8h8v-6H3v6Zm10 0h8V11h-8v10Zm0-18v6h8V3h-8Z",
  shipment: "M3 7h11v8H3V7Zm11 3h4l3 3v2h-7v-5ZM6.5 19a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Zm11 0a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z",
  supplier: "M3 21V8l6-3 6 3v3h6v10H3Zm2-2h4v-4H5v4Zm0-6h4V9H5v4Zm6 6h2v-4h-2v4Zm0-6h2V9h-2v4Zm6 6h2v-6h-2v6Z",
  product: "M21 8 12 3 3 8v8l9 5 9-5V8Zm-9 11-7-3.9V9.4l7 3.9v5.7Zm0-7.5L5.3 7.6 12 3.9l6.7 3.7L12 11.5Z",
  alert: "M12 22a2.2 2.2 0 0 0 2.2-2.2H9.8A2.2 2.2 0 0 0 12 22Zm7-6v-5a7 7 0 0 0-5-6.7V3a2 2 0 1 0-4 0v1.3A7 7 0 0 0 5 11v5l-2 2v1h18v-1l-2-2Z",
  logs: "M4 4h16v4H4V4Zm0 6h16v4H4v-4Zm0 6h10v4H4v-4Zm12 1.5 2 2 4-4-1.4-1.4L18 16.7l-.6-.6-1.4 1.4Z",
  settings: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm9 4 2-1.5-2-3.5-2.4 1a7 7 0 0 0-1.7-1l-.4-2.5h-4l-.4 2.5a7 7 0 0 0-1.7 1l-2.4-1-2 3.5L3 12l-2 1.5 2 3.5 2.4-1a7 7 0 0 0 1.7 1l.4 2.5h4l.4-2.5a7 7 0 0 0 1.7-1l2.4 1 2-3.5L21 12Z",
  sun: "M12 17a5 5 0 1 1 0-10 5 5 0 0 1 0 10Zm0-13V1m0 22v-3m8-8h3M1 12h3m13.7-6.7 2-2M4.3 19.7l2-2m0-11.4-2-2m15.4 15.4-2-2",
  moon: "M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z",
  logout: "M16 17v-2H9V9h7V7l5 5-5 5ZM4 3h8v2H6v14h6v2H4V3Z",
  plus: "M11 11V5h2v6h6v2h-6v6h-2v-6H5v-2h6Z",
  search: "m21 21-5.2-5.2M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z",
  check: "m9 16.2-3.5-3.5L4 14.2 9 19l11-11-1.5-1.5L9 16.2Z",
  x: "m18 6-1.4-1.4L12 9.2 7.4 4.6 6 6l4.6 4.6L6 15.2 7.4 16.6 12 12l4.6 4.6L18 15.2l-4.6-4.6L18 6Z",
  trash: "M6 7h12l-1 14H7L6 7Zm3-3h6l1 2H8l1-2Zm-5 2h16v2H4V6Z",
  edit: "M3 17.2V21h3.8L18 9.8 14.2 6 3 17.2ZM20.7 7.3a1 1 0 0 0 0-1.4l-2.6-2.6a1 1 0 0 0-1.4 0l-1.8 1.8L18.9 9l1.8-1.7Z",
  chevron: "M9 6 8 7l5 5-5 5 1 1 6-6-6-6Z",
  lever: "M7 4h10v4H7V4Zm3 6h4v10h-4V10Z",
  bolt: "M13 2 4 14h6l-1 8 9-12h-6l1-8Z",
  dot: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z",
  eye: "M12 5C6.5 5 2.7 9 1 12c1.7 3 5.5 7 11 7s9.3-4 11-7c-1.7-3-5.5-7-11-7Zm0 11a4 4 0 1 1 0-8 4 4 0 0 1 0 8Z",
  eyeoff: "M2 5.3 3.3 4 20 20.7 18.7 22l-3-3a11 11 0 0 1-3.7.6c-5.5 0-9.3-4-11-7a14 14 0 0 1 3.8-4.3L2 5.3ZM12 7a5 5 0 0 1 5 5c0 .6-.1 1.2-.3 1.7l-6.4-6.4C10.8 7.1 11.4 7 12 7Z",
  pulse: "M3 12h4l2-6 4 12 2-6h6",
  flag: "M5 3v18H3V3h2Zm2 1h12l-2 4 2 4H7V4Z",
  link: "M10 13a5 5 0 0 0 7 0l3-3a5 5 0 1 0-7-7l-2 2m-1 8a5 5 0 0 1-7 0 5 5 0 0 1 0-7l2-2",
};

export function Icon({ name, size = 18 }: { name: string; size?: number }) {
  const filled = ["alert", "product", "shipment", "dashboard", "logs", "supplier", "settings", "logout", "plus", "check", "x", "trash", "edit", "chevron", "lever", "bolt", "dot", "eye", "eyeoff", "flag"];
  const stroke = !filled.includes(name);
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"
      fill={stroke ? "none" : "currentColor"}
      stroke={stroke ? "currentColor" : "none"}
      strokeWidth={stroke ? 1.8 : 0} strokeLinecap="round" strokeLinejoin="round">
      <path d={PATHS[name] || PATHS.dot} />
    </svg>
  );
}

/* ------------------------------------------------------------------ toasts */

type ToastKind = "success" | "error" | "info" | "warn";
interface Toast { id: number; kind: ToastKind; text: string; }
let toastSeq = 1;
const toastSubs = new Set<(t: Toast[]) => void>();
let toasts: Toast[] = [];

function emit() {
  toastSubs.forEach((s) => s(toasts));
}
function push(kind: ToastKind, text: string) {
  const t = { id: toastSeq++, kind, text };
  toasts = [...toasts, t];
  emit();
  setTimeout(() => {
    toasts = toasts.filter((x) => x.id !== t.id);
    emit();
  }, 4200);
}
export const toast = {
  success: (t: string) => push("success", t),
  error: (t: string) => push("error", t),
  info: (t: string) => push("info", t),
  warn: (t: string) => push("warn", t),
};

function ToastHost() {
  const [list, setList] = useState<Toast[]>(toasts);
  useEffect(() => {
    const s = (t: Toast[]) => setList([...t]);
    toastSubs.add(s);
    return () => { toastSubs.delete(s); };
  }, []);
  return (
    <div className="toast-host">
      {list.map((t) => (
        <div key={t.id} className={`toast toast--${t.kind}`}>
          <Icon name={t.kind === "success" ? "check" : t.kind === "error" ? "x" : t.kind === "warn" ? "flag" : "dot"} size={15} />
          <span>{t.text}</span>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------- confirm / prompt modals */

interface DialogState {
  kind: "confirm" | "prompt";
  title: string;
  message?: string;
  confirmText: string;
  danger?: boolean;
  defaultValue?: string;
  placeholder?: string;
  resolve: (v: boolean | string | null) => void;
}
let dialogSub: ((d: DialogState | null) => void) | null = null;

export function confirmDialog(o: { title: string; message?: string; confirmText?: string; danger?: boolean }): Promise<boolean> {
  return new Promise((resolve) => {
    dialogSub?.({ kind: "confirm", title: o.title, message: o.message, confirmText: o.confirmText || "Confirm", danger: o.danger, resolve: (v) => resolve(v === true) });
  });
}
export function promptDialog(o: { title: string; message?: string; confirmText?: string; defaultValue?: string; placeholder?: string }): Promise<string | null> {
  return new Promise((resolve) => {
    dialogSub?.({ kind: "prompt", title: o.title, message: o.message, confirmText: o.confirmText || "Save", defaultValue: o.defaultValue, placeholder: o.placeholder, resolve: (v) => resolve(typeof v === "string" ? v : null) });
  });
}

function DialogHost() {
  const [d, setD] = useState<DialogState | null>(null);
  const [val, setVal] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    dialogSub = (next) => { setD(next); setVal(next?.defaultValue || ""); };
    return () => { dialogSub = null; };
  }, []);
  useEffect(() => {
    if (d?.kind === "prompt") setTimeout(() => inputRef.current?.focus(), 30);
  }, [d]);
  if (!d) return null;
  const close = (v: boolean | string | null) => { d.resolve(v); setD(null); };
  return (
    <div className="modal-scrim" onMouseDown={() => close(d.kind === "confirm" ? false : null)}>
      <div className="modal" onMouseDown={(e) => e.stopPropagation()}>
        <h3 className="modal__title">{d.title}</h3>
        {d.message && <p className="modal__msg">{d.message}</p>}
        {d.kind === "prompt" && (
          <input ref={inputRef} className="field" value={val} placeholder={d.placeholder}
            onChange={(e) => setVal(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") close(val); if (e.key === "Escape") close(null); }} />
        )}
        <div className="modal__actions">
          <button className="btn btn--ghost" onClick={() => close(d.kind === "confirm" ? false : null)}>Cancel</button>
          <button className={`btn ${d.danger ? "btn--danger" : "btn--primary"}`} onClick={() => close(d.kind === "confirm" ? true : val)}>
            {d.confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------ password input */

export function PasswordInput(props: { value: string; onChange: (v: string) => void; placeholder?: string; autoFocus?: boolean; onEnter?: () => void }) {
  const [show, setShow] = useState(false);
  return (
    <div className="pw">
      <input className="field" type={show ? "text" : "password"} value={props.value}
        placeholder={props.placeholder} autoFocus={props.autoFocus}
        onChange={(e) => props.onChange(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter") props.onEnter?.(); }} />
      <button type="button" className="pw__toggle" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide" : "Show"}>
        <Icon name={show ? "eyeoff" : "eye"} size={16} />
      </button>
    </div>
  );
}

/* --------------------------------------------------------------------- host */

export function UIHost() {
  return (<><ToastHost /><DialogHost /></>);
}
