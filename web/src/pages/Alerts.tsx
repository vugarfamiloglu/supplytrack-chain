import { useEffect, useState } from "react";
import { api } from "../api";
import { useLive } from "../live";
import type { Alert } from "../types";
import { Icon, toast } from "../ui";
import { EmptyState, fmtDateTime } from "../bits";

export function Alerts() {
  const [rows, setRows] = useState<Alert[]>([]);
  const liveState = useLive();

  const load = () => api.alerts().then(setRows).catch(() => {});
  useEffect(() => { load(); }, []);
  useEffect(() => { if (liveState.lastAlert || liveState.rev) load(); /* eslint-disable-next-line */ }, [liveState.lastAlert, liveState.rev]);

  const ack = async (a: Alert) => { await api.ackAlert(a.id); toast.success("Alert acknowledged"); load(); };
  const ackAll = async () => { await api.ackAll(); toast.success("All alerts acknowledged"); load(); };

  const open = rows.filter((a) => !a.acked);

  return (
    <div className="wb-wide">
      <div className="page-head">
        <div><h1>Delay alerts</h1><p>Shipments breaching their ETA</p></div>
        {open.length > 0 && <button className="btn btn--ghost" onClick={ackAll}><Icon name="check" size={15} />Acknowledge all ({open.length})</button>}
      </div>

      <div className="panel">
        <div className="panel__head">
          <h3>Active & resolved</h3>
          <span className="sub">{open.length} open · {rows.length - open.length} acknowledged</span>
        </div>
        <div className="panel__body" style={{ paddingTop: 6 }}>
          {rows.length === 0 ? <EmptyState icon="alert" text="No alerts — every shipment is on schedule" /> : (
            <div className="stack" style={{ gap: 10 }}>
              {rows.map((a) => (
                <div key={a.id} className="row" style={{ gap: 14, padding: "12px 14px", border: "1px solid var(--line)", borderRadius: "var(--r-md)", background: a.acked ? "var(--surface-2)" : "var(--surface)", opacity: a.acked ? 0.7 : 1 }}>
                  <div className="feed__ic" data-t="delay" style={{ width: 38, height: 38 }}><Icon name="alert" size={18} /></div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>{a.message}</div>
                    <div className="feed__meta"><span className={`badge badge--delayed`} style={{ marginRight: 8 }}><span className="dot" />{a.level}</span><span className="feed__ref">{a.shipment_ref}</span> · {fmtDateTime(a.at)}</div>
                  </div>
                  {a.acked ? <span className="badge badge--delivered"><span className="dot" />Acknowledged</span> : <button className="btn btn--ghost btn--sm" onClick={() => ack(a)}><Icon name="check" size={14} />Acknowledge</button>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
