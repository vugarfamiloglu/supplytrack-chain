import { useEffect, useState } from "react";
import { api } from "../api";
import { useLive } from "../live";
import { useResizableColumns } from "../table";
import type { Product, Shipment, Supplier, TrackEvent } from "../types";
import { PIPELINE, STATUS_LABEL } from "../types";
import { confirmDialog, Icon, toast } from "../ui";
import { EmptyState, etaTone, fmtDate, fmtDateTime, StatusBadge, Stepper } from "../bits";

const FILTERS = ["all", "ordered", "shipped", "in_transit", "delivered", "delayed"];

export function Shipments() {
  const [rows, setRows] = useState<Shipment[]>([]);
  const [filter, setFilter] = useState("all");
  const [selId, setSelId] = useState<string | null>(null);
  const [detail, setDetail] = useState<{ shipment: Shipment; events: TrackEvent[] } | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const liveState = useLive();
  const setTable = useResizableColumns("shipments");

  const load = () => api.shipments(filter === "all" ? undefined : filter).then(setRows).catch(() => {});
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [filter]);
  useEffect(() => { if (liveState.rev) { load(); if (selId) loadDetail(selId); } /* eslint-disable-next-line */ }, [liveState.rev]);

  const loadDetail = (id: string) => api.shipment(id).then(setDetail).catch(() => setDetail(null));
  const select = (id: string) => { setSelId(id); loadDetail(id); };

  const advance = async () => {
    if (!detail) return;
    try {
      await api.advanceShipment(detail.shipment.id);
      toast.success(`${detail.shipment.ref} advanced`);
      load();
      loadDetail(detail.shipment.id);
    } catch (e) { toast.error((e as Error).message); }
  };

  const remove = async () => {
    if (!detail) return;
    const ok = await confirmDialog({ title: `Delete ${detail.shipment.ref}?`, message: "This removes the shipment and its tracking history.", confirmText: "Delete", danger: true });
    if (!ok) return;
    await api.deleteShipment(detail.shipment.id);
    toast.success("Shipment deleted");
    setSelId(null); setDetail(null); load();
  };

  return (
    <div className="wb-wide">
      <div className="page-head">
        <div><h1>Shipments</h1><p>Track every order across the pipeline</p></div>
        <button className="btn btn--primary" onClick={() => setShowCreate(true)}><Icon name="plus" size={16} />New shipment</button>
      </div>

      <div className="row" style={{ marginBottom: 16, flexWrap: "wrap" }}>
        {FILTERS.map((f) => (
          <button key={f} className={`btn btn--sm ${filter === f ? "btn--primary" : "btn--ghost"}`} onClick={() => setFilter(f)}>
            {f === "all" ? "All" : f === "delayed" ? "Delayed" : STATUS_LABEL[f as keyof typeof STATUS_LABEL] || f}
          </button>
        ))}
      </div>

      <div className="grid-2" style={{ alignItems: "start" }}>
        <div className="panel">
          <div className="rtable-wrap">
            <table className="rtable" ref={setTable}>
              <thead><tr>
                <th style={{ width: 104 }}>Ref</th><th>Product</th><th style={{ width: 150 }}>Supplier</th>
                <th style={{ width: 120 }}>Status</th><th style={{ width: 92 }}>Qty</th><th style={{ width: 110 }}>ETA</th>
              </tr></thead>
              <tbody>
                {rows.map((s) => (
                  <tr key={s.id} className={selId === s.id ? "is-active" : ""} style={{ cursor: "pointer" }} onClick={() => select(s.id)}>
                    <td className="cell-ref">{s.ref}</td>
                    <td>{s.product_name}</td>
                    <td className="cell-mut">{s.supplier_name}</td>
                    <td><StatusBadge status={s.status} delayed={s.delayed} /></td>
                    <td className="mono">{s.qty}</td>
                    <td className="mono" style={{ color: etaTone(s) }}>{fmtDate(s.eta)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {rows.length === 0 && <EmptyState icon="shipment" text="No shipments match this filter" />}
          </div>
        </div>

        <div className="panel" style={{ position: "sticky", top: 0 }}>
          {!detail ? (
            <div className="panel__body"><EmptyState icon="shipment" text="Select a shipment to see its journey" /></div>
          ) : (
            <>
              <div className="panel__head">
                <div><h3>{detail.shipment.ref}</h3><span className="sub">{detail.shipment.lane}</span></div>
                <StatusBadge status={detail.shipment.status} delayed={detail.shipment.delayed} />
              </div>
              <div className="panel__body stack">
                <Stepper status={detail.shipment.status} delayed={detail.shipment.delayed} />

                <div className="detail-meta">
                  <div><div className="dm__k">Product</div><div className="dm__v">{detail.shipment.product_name}</div></div>
                  <div><div className="dm__k">Supplier</div><div className="dm__v">{detail.shipment.supplier_name}</div></div>
                  <div><div className="dm__k">Quantity</div><div className="dm__v mono">{detail.shipment.qty}</div></div>
                  <div><div className="dm__k">Route</div><div className="dm__v">{detail.shipment.origin} → {detail.shipment.destination}</div></div>
                  <div><div className="dm__k">Ordered</div><div className="dm__v mono">{fmtDate(detail.shipment.ordered_at)}</div></div>
                  <div><div className="dm__k">ETA</div><div className="dm__v mono" style={{ color: etaTone(detail.shipment) }}>{fmtDate(detail.shipment.eta)}</div></div>
                  {detail.shipment.delivered_at && <div><div className="dm__k">Delivered</div><div className="dm__v mono">{fmtDate(detail.shipment.delivered_at)}</div></div>}
                  <div><div className="dm__k">Progress</div><div className="dm__v mono">{detail.shipment.progress}%</div></div>
                </div>

                <div className="row">
                  <button className="btn btn--primary btn--sm" disabled={detail.shipment.status === "delivered"} onClick={advance}>
                    <Icon name="chevron" size={14} />{detail.shipment.status === "delivered" ? "Delivered" : `Advance to ${nextLabel(detail.shipment.status)}`}
                  </button>
                  <div className="spacer" />
                  <button className="btn btn--ghost btn--sm" onClick={remove}><Icon name="trash" size={14} /></button>
                </div>

                <div>
                  <div className="flabel" style={{ marginBottom: 10 }}>Tracking history</div>
                  {detail.events.length === 0 ? <EmptyState icon="logs" text="No events yet" /> : (
                    <div className="timeline">
                      {detail.events.map((e) => (
                        <div key={e.id} className="tl-row">
                          <span className="tl-dot" data-t={e.type} />
                          <div><div className="tl-msg">{e.message}</div><div className="tl-at">{fmtDateTime(e.at)}</div></div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {showCreate && <CreateModal onClose={() => setShowCreate(false)} onDone={() => { setShowCreate(false); load(); }} />}
    </div>
  );
}

function nextLabel(status: string): string {
  const i = PIPELINE.indexOf(status as never);
  const n = PIPELINE[i + 1];
  return n ? STATUS_LABEL[n] : "—";
}

function CreateModal({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [form, setForm] = useState({ ref: "", product_id: "", supplier_id: "", qty: 100, origin: "", destination: "Baku AZ", lane: "", lead_days: 14 });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.suppliers().then(setSuppliers).catch(() => {});
    api.products().then(setProducts).catch(() => {});
  }, []);

  const set = (k: string, v: string | number) => setForm((f) => ({ ...f, [k]: v }));

  // auto-fill supplier from product
  const onProduct = (id: string) => {
    const p = products.find((x) => x.id === id);
    setForm((f) => ({ ...f, product_id: id, supplier_id: p?.supplier_id || f.supplier_id }));
  };

  const submit = async () => {
    if (!form.product_id || !form.supplier_id) { toast.error("Pick a product and supplier"); return; }
    setBusy(true);
    try {
      await api.createShipment(form);
      toast.success("Shipment created");
      onDone();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <div className="modal-scrim" onMouseDown={onClose}>
      <div className="modal modal--wide" onMouseDown={(e) => e.stopPropagation()}>
        <h3 className="modal__title">New shipment</h3>
        <p className="modal__msg">Create a purchase order and start tracking it through the pipeline.</p>
        <div className="frow">
          <div className="fgroup"><label className="flabel">Product</label>
            <select className="field" value={form.product_id} onChange={(e) => onProduct(e.target.value)}>
              <option value="">Select product…</option>
              {products.map((p) => <option key={p.id} value={p.id}>{p.sku} · {p.name}</option>)}
            </select>
          </div>
          <div className="fgroup"><label className="flabel">Supplier</label>
            <select className="field" value={form.supplier_id} onChange={(e) => set("supplier_id", e.target.value)}>
              <option value="">Select supplier…</option>
              {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
        </div>
        <div className="frow">
          <div className="fgroup"><label className="flabel">Quantity</label><input className="field" type="number" value={form.qty} onChange={(e) => set("qty", +e.target.value)} /></div>
          <div className="fgroup"><label className="flabel">Lead time (days)</label><input className="field" type="number" value={form.lead_days} onChange={(e) => set("lead_days", +e.target.value)} /></div>
        </div>
        <div className="frow">
          <div className="fgroup"><label className="flabel">Origin</label><input className="field" value={form.origin} placeholder="Hamburg DE" onChange={(e) => set("origin", e.target.value)} /></div>
          <div className="fgroup"><label className="flabel">Destination</label><input className="field" value={form.destination} onChange={(e) => set("destination", e.target.value)} /></div>
        </div>
        <div className="frow">
          <div className="fgroup"><label className="flabel">Lane</label><input className="field" value={form.lane} placeholder="Hamburg → Baku" onChange={(e) => set("lane", e.target.value)} /></div>
          <div className="fgroup"><label className="flabel">Reference (optional)</label><input className="field" value={form.ref} placeholder="auto" onChange={(e) => set("ref", e.target.value)} /></div>
        </div>
        <div className="modal__actions">
          <button className="btn btn--ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn--primary" disabled={busy} onClick={submit}>{busy ? "Creating…" : "Create shipment"}</button>
        </div>
      </div>
    </div>
  );
}
