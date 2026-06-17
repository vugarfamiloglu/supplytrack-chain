import { useEffect, useState } from "react";
import { api } from "../api";
import { useResizableColumns } from "../table";
import type { Supplier } from "../types";
import { confirmDialog, Icon, toast } from "../ui";
import { EmptyState } from "../bits";

const BLANK: Partial<Supplier> = { name: "", country: "", category: "Electronics", reliability: 90, lead_time_days: 14 };
const CATEGORIES = ["Electronics", "Apparel", "Raw Materials", "Machinery", "Packaging", "Food & Beverage", "Other"];

export function Suppliers() {
  const [rows, setRows] = useState<Supplier[]>([]);
  const [edit, setEdit] = useState<Partial<Supplier> | null>(null);
  const setTable = useResizableColumns("suppliers");

  const load = () => api.suppliers().then(setRows).catch(() => {});
  useEffect(() => { load(); }, []);

  const remove = async (s: Supplier) => {
    const ok = await confirmDialog({ title: `Delete ${s.name}?`, message: "Products linked to this supplier will keep their reference.", confirmText: "Delete", danger: true });
    if (!ok) return;
    await api.deleteSupplier(s.id);
    toast.success("Supplier removed");
    load();
  };

  const save = async () => {
    if (!edit?.name?.trim()) { toast.error("Name is required"); return; }
    try {
      if (edit.id) await api.updateSupplier(edit.id, edit);
      else await api.createSupplier(edit);
      toast.success("Supplier saved");
      setEdit(null); load();
    } catch (e) { toast.error((e as Error).message); }
  };

  return (
    <div className="wb-wide">
      <div className="page-head">
        <div><h1>Suppliers</h1><p>Vendor reliability & lead times</p></div>
        <button className="btn btn--primary" onClick={() => setEdit({ ...BLANK })}><Icon name="plus" size={16} />Add supplier</button>
      </div>

      <div className="panel">
        <div className="rtable-wrap">
          <table className="rtable" ref={setTable}>
            <thead><tr>
              <th>Name</th><th style={{ width: 130 }}>Country</th><th style={{ width: 150 }}>Category</th>
              <th style={{ width: 170 }}>Reliability</th><th style={{ width: 100 }}>Lead</th><th style={{ width: 90 }}>Actions</th>
            </tr></thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s.id}>
                  <td style={{ fontWeight: 600 }}>{s.name}</td>
                  <td className="cell-mut">{s.country}</td>
                  <td className="cell-mut">{s.category}</td>
                  <td>
                    <div className="row" style={{ gap: 8 }}>
                      <span className="bar-track" style={{ flex: 1 }}><span className="bar-fill" style={{ width: `${s.reliability}%`, background: s.reliability >= 90 ? "var(--delivered)" : s.reliability >= 80 ? "var(--transit)" : "var(--delayed)" }} /></span>
                      <span className="mono" style={{ fontSize: 12 }}>{s.reliability}%</span>
                    </div>
                  </td>
                  <td className="mono">{s.lead_time_days}d</td>
                  <td>
                    <div className="row" style={{ gap: 4 }}>
                      <button className="iconbtn" style={{ width: 30, height: 30 }} onClick={() => setEdit(s)}><Icon name="edit" size={14} /></button>
                      <button className="iconbtn" style={{ width: 30, height: 30 }} onClick={() => remove(s)}><Icon name="trash" size={14} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && <EmptyState icon="supplier" text="No suppliers yet" />}
        </div>
      </div>

      {edit && (
        <div className="modal-scrim" onMouseDown={() => setEdit(null)}>
          <div className="modal" onMouseDown={(e) => e.stopPropagation()}>
            <h3 className="modal__title">{edit.id ? "Edit supplier" : "Add supplier"}</h3>
            <div style={{ marginTop: 14 }}>
              <div className="fgroup"><label className="flabel">Name</label><input className="field" value={edit.name || ""} autoFocus onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></div>
              <div className="frow">
                <div className="fgroup"><label className="flabel">Country</label><input className="field" value={edit.country || ""} onChange={(e) => setEdit({ ...edit, country: e.target.value })} /></div>
                <div className="fgroup"><label className="flabel">Category</label>
                  <select className="field" value={edit.category} onChange={(e) => setEdit({ ...edit, category: e.target.value })}>
                    {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                  </select>
                </div>
              </div>
              <div className="frow">
                <div className="fgroup"><label className="flabel">Reliability %</label><input className="field" type="number" min={0} max={100} value={edit.reliability ?? 90} onChange={(e) => setEdit({ ...edit, reliability: +e.target.value })} /></div>
                <div className="fgroup"><label className="flabel">Lead time (days)</label><input className="field" type="number" value={edit.lead_time_days ?? 14} onChange={(e) => setEdit({ ...edit, lead_time_days: +e.target.value })} /></div>
              </div>
            </div>
            <div className="modal__actions">
              <button className="btn btn--ghost" onClick={() => setEdit(null)}>Cancel</button>
              <button className="btn btn--primary" onClick={save}>Save supplier</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
