import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";
import { FlowBars, StatusBars } from "../charts";
import { useLive } from "../live";
import type { DashboardData, TrackEvent } from "../types";
import { EmptyState, fmtDate, relTime, StatusBadge } from "../bits";
import { Icon } from "../ui";

const FEED_ICON: Record<string, string> = { created: "plus", status: "shipment", delay: "alert", delivered: "check" };

export function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const liveState = useLive();
  const nav = useNavigate();

  const load = () => api.dashboard().then(setData).catch(() => {});
  useEffect(() => { load(); }, []);
  useEffect(() => { if (liveState.rev) load(); }, [liveState.rev]);

  const metrics = liveState.metrics ?? data?.metrics ?? null;

  const feed = useMemo(() => {
    const seen = new Set<string>();
    const out: TrackEvent[] = [];
    for (const e of [...liveState.events, ...(data?.feed || [])]) {
      if (seen.has(e.id)) continue;
      seen.add(e.id);
      out.push(e);
    }
    return out.slice(0, 14);
  }, [liveState.events, data]);

  if (!metrics) {
    return <div className="kpi-grid">{Array.from({ length: 5 }).map((_, i) => <div key={i} className="skeleton" style={{ height: 110 }} />)}</div>;
  }

  const maxPhase = Math.max(1, ...metrics.pipeline.map((p) => p.count));
  const topSup = metrics.top_suppliers;
  const maxSup = Math.max(1, ...topSup.map((s) => s.shipments));

  const kpis = [
    { k: "Total shipments", v: metrics.shipments, foot: `${metrics.active} active`, tone: "brand", icon: "shipment" },
    { k: "Delivered", v: metrics.delivered, foot: `${metrics.on_time_rate}% on time`, tone: "delivered", icon: "check" },
    { k: "Delayed", v: metrics.delayed, foot: metrics.delayed > 0 ? "needs attention" : "all on schedule", tone: "delayed", icon: "alert", bad: metrics.delayed > 0 },
    { k: "Suppliers", v: metrics.suppliers, foot: `${metrics.products} products`, tone: "ink", icon: "supplier" },
    { k: "Open alerts", v: metrics.open_alerts, foot: "delay signals", tone: metrics.open_alerts > 0 ? "delayed" : "ink", icon: "flag", bad: metrics.open_alerts > 0 },
  ];

  return (
    <div className="wb-wide">
      <div className="page-head">
        <div>
          <h1>Supply overview</h1>
          <p>Live fleet status across the chain · {fmtDate(new Date().toISOString())}</p>
        </div>
        <button className="btn btn--primary" onClick={() => nav("/shipments")}><Icon name="plus" size={16} />New shipment</button>
      </div>

      <div className="kpi-grid">
        {kpis.map((c, i) => (
          <div key={c.k} className="kpi" data-tone={c.tone} style={{ animationDelay: `${i * 55}ms` }}>
            <div className="kpi__strip" />
            <div className="kpi__body">
              <div className="kpi__k"><Icon name={c.icon} size={13} />{c.k}</div>
              <div className="kpi__v">{c.v}</div>
              <div className="kpi__foot">{c.bad ? <b className="bad">{c.foot}</b> : <b>{c.foot}</b>}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="panel" style={{ marginBottom: 18 }}>
        <div className="panel__head">
          <h3>Pipeline distribution</h3>
          <span className="sub">{metrics.active} in flight · {metrics.delayed} delayed</span>
        </div>
        <div className="pipeline-hero">
          {metrics.pipeline.map((p) => (
            <div key={p.label} className="phase" data-tone={p.tone}>
              <div className="phase__n">{p.count}</div>
              <div className="phase__track"><div className="phase__fill" style={{ width: `${(p.count / maxPhase) * 100}%` }} /></div>
              <div className="phase__node" />
              <div className="phase__lbl"><span className="dot" />{p.label.replace("_", " ")}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid-2" style={{ marginBottom: 18 }}>
        <div className="panel">
          <div className="panel__head"><h3>Status mix</h3><span className="sub">All shipments</span></div>
          <div className="panel__body"><StatusBars data={metrics.status_mix} /></div>
        </div>
        <div className="panel">
          <div className="panel__head"><h3>Top suppliers by volume</h3><span className="sub">On-time delivered</span></div>
          <div className="panel__body">
            {topSup.length === 0 ? <EmptyState icon="supplier" text="No supplier activity yet" /> : (
              <div className="bars">
                {topSup.map((s) => (
                  <div key={s.name} className="bar-row" title={`${s.on_time} on-time · ${s.delayed} delayed`}>
                    <span className="nm">{s.name}</span>
                    <span className="bar-track"><span className="bar-fill" style={{ width: `${(s.shipments / maxSup) * 100}%`, background: s.delayed > 0 ? "var(--transit)" : "var(--brand)" }} /></span>
                    <span className="vv">{s.shipments}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="grid-2">
        <div className="panel">
          <div className="panel__head"><h3>7-day flow</h3><span className="sub">Delivered vs delay alerts</span></div>
          <div className="panel__body"><FlowBars data={metrics.delay_trend} /></div>
        </div>
        <div className="panel">
          <div className="panel__head">
            <h3>Live activity</h3>
            <span className="sub row"><span className={`live-dot ${liveState.connected ? "" : "off"}`} />{liveState.connected ? "Streaming" : "Offline"}</span>
          </div>
          <div className="panel__body" style={{ paddingTop: 6, paddingBottom: 6 }}>
            {feed.length === 0 ? <EmptyState icon="pulse" text="Waiting for shipment events…" /> : (
              <div className="feed">
                {feed.map((e) => (
                  <div key={e.id} className="feed__row">
                    <div className="feed__ic" data-t={e.type}><Icon name={FEED_ICON[e.type] || "dot"} size={15} /></div>
                    <div className="feed__main">
                      <div className="feed__msg">{e.message}</div>
                      <div className="feed__meta"><span className="feed__ref">{e.shipment_ref}</span> · {relTime(e.at)}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="panel" style={{ marginTop: 18 }}>
        <div className="panel__head"><h3>Recent shipments</h3><span className="sub">Latest 10 orders</span></div>
        <div className="rtable-wrap">
          <table className="rtable">
            <thead><tr><th style={{ width: 110 }}>Ref</th><th>Product</th><th style={{ width: 160 }}>Supplier</th><th style={{ width: 130 }}>Status</th><th style={{ width: 120 }}>ETA</th></tr></thead>
            <tbody>
              {(data?.recent || []).map((s) => (
                <tr key={s.id} style={{ cursor: "pointer" }} onClick={() => nav("/shipments")}>
                  <td className="cell-ref">{s.ref}</td>
                  <td>{s.product_name}</td>
                  <td className="cell-mut">{s.supplier_name}</td>
                  <td><StatusBadge status={s.status} delayed={s.delayed} /></td>
                  <td className="cell-mut mono">{fmtDate(s.eta)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
