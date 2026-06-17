import { PIPELINE, STATUS_LABEL, type Status } from "./types";
import { Icon } from "./ui";

const TONE: Record<Status, string> = {
  ordered: "order",
  shipped: "shipped",
  in_transit: "transit",
  delivered: "delivered",
};

export function StatusBadge({ status, delayed }: { status: Status; delayed?: boolean }) {
  if (delayed && status !== "delivered") {
    return <span className="badge badge--delayed"><span className="dot" />Delayed</span>;
  }
  return (
    <span className={`badge badge--${TONE[status]}`}>
      <span className="dot" />
      {STATUS_LABEL[status]}
    </span>
  );
}

// Compact per-shipment pipeline stepper.
export function Stepper({ status, delayed }: { status: Status; delayed?: boolean }) {
  const idx = PIPELINE.indexOf(status);
  return (
    <div>
      <div className="stepper">
        {PIPELINE.map((s, i) => {
          const done = i < idx;
          const current = i === idx;
          return (
            <div key={s} className={`step ${done ? "done" : ""} ${current ? "current" : ""} ${current && delayed ? "delayed" : ""}`}>
              <span className="step__dot">{done ? <Icon name="check" size={12} /> : current ? <Icon name="dot" size={11} /> : i + 1}</span>
              {i < PIPELINE.length - 1 && <span className="step__bar" />}
            </div>
          );
        })}
      </div>
      <div className="step__labels">
        {PIPELINE.map((s) => <span key={s} className="step__label">{STATUS_LABEL[s]}</span>)}
      </div>
    </div>
  );
}

export function EmptyState({ icon = "product", text }: { icon?: string; text: string }) {
  return (
    <div className="empty">
      <Icon name={icon} size={34} />
      <div>{text}</div>
    </div>
  );
}

export function fmtDate(s?: string): string {
  if (!s) return "—";
  const d = new Date(s);
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

export function fmtDateTime(s?: string | number): string {
  if (!s) return "—";
  const d = new Date(s);
  return d.toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function relTime(s?: string): string {
  if (!s) return "";
  const diff = Date.now() - new Date(s).getTime();
  const m = Math.round(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
}

export function etaTone(s: { eta: string; status: Status; delayed: boolean }): string {
  if (s.status === "delivered") return "var(--ink-soft)";
  if (s.delayed) return "var(--delayed)";
  if (new Date(s.eta).getTime() - Date.now() < 3 * 86400000) return "var(--transit)";
  return "var(--ink-soft)";
}
