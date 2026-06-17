import { useEffect, useState } from "react";
import { api } from "../api";
import { useResizableColumns } from "../table";
import type { Product, Supplier } from "../types";
import { confirmDialog, Icon, toast } from "../ui";
import { EmptyState } from "../bits";

const BLANK: Partial<Product> = { sku: "", name: "", category: "Electronics", supplier_id: "", unit: "unit" };
const CATEGORIES = ["Electronics", "Apparel", "Raw Materials", "Machinery", "Packaging", "Food & Beverage", "Other"];

export function Products() {
  const [rows, setRows] = useState<Product[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [edit, setEdit] = useState<Partial<Product> | null>(null);
  const setTable = useResizableColumns("products");

  const load = () => api.products().then(setRows).catch(() => {});
  useEffect(() => { load(); api.suppliers().then(setSuppliers).catch(() => {}); }, []);

  const remove = async (p: Product) => {
    const ok = await confirmDialog({ title: `Delete ${p.name}?`, message: "This SKU will be removed from the catalog.", confirmText: "Delete", danger: true });
    if (!ok) return;
    await api.deleteProduct(p.id);
    toast.success("Product removed");
    load();
  };

  const save = async () => {
    if (!edit?.name?.trim() || !edit.supplier_id) { toast.error("Name and supplier are required"); return; }
    try {
      if (edit.id) await api.updateProduct(edit.id, edit);
      else await api.createProduct(edit);
      toast.success("Product saved");
      setEdit(null); load();
    } catch (e) { toast.error((e as Error).message); }
  };

  return (
    <div className="wb-wide">
      <div className="page-head">
        <div><h1>Products</h1><p>SKUs sourced across the chain</p></div>
        <button className="btn btn--primary" onClick={() => setEdit({ ...BLANK })}><Icon name="plus" size={16} />Add product</button>
      </div>

      <div className="panel">
        <div className="rtable-wrap">
          <table className="rtable" ref={setTable}>
            <thead><tr>
              <th style={{ width: 110 }}>SKU</th><th>Name</th><th style={{ width: 150 }}>Category</th>
              <th style={{ width: 170 }}>Supplier</th><th style={{ width: 90 }}>Unit</th><th style={{ width: 90 }}>Actions</th>
            </tr></thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id}>
                  <td className="cell-ref">{p.sku}</td>
                  <td style={{ fontWeight: 600 }}>{p.name}</td>
                  <td className="cell-mut">{p.category}</td>
                  <td className="cell-mut">{p.supplier_name}</td>
                  <td className="mono cell-mut">{p.unit}</td>
                  <td>
                    <div className="row" style={{ gap: 4 }}>
                      <button className="iconbtn" style={{ width: 30, height: 30 }} onClick={() => setEdit(p)}><Icon name="edit" size={14} /></button>
                      <button className="iconbtn" style={{ width: 30, height: 30 }} onClick={() => remove(p)}><Icon name="trash" size={14} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && <EmptyState icon="product" text="No products yet" />}
        </div>
      </div>

      {edit && (
        <div className="modal-scrim" onMouseDown={() => setEdit(null)}>
          <div className="modal" onMouseDown={(e) => e.stopPropagation()}>
            <h3 className="modal__title">{edit.id ? "Edit product" : "Add product"}</h3>
            <div style={{ marginTop: 14 }}>
              <div className="frow">
                <div className="fgroup"><label className="flabel">SKU</label><input className="field" value={edit.sku || ""} placeholder="EL-1001" onChange={(e) => setEdit({ ...edit, sku: e.target.value })} /></div>
                <div className="fgroup"><label className="flabel">Unit</label><input className="field" value={edit.unit || ""} onChange={(e) => setEdit({ ...edit, unit: e.target.value })} /></div>
              </div>
              <div className="fgroup"><label className="flabel">Name</label><input className="field" value={edit.name || ""} autoFocus onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></div>
              <div className="frow">
                <div className="fgroup"><label className="flabel">Category</label>
                  <select className="field" value={edit.category} onChange={(e) => setEdit({ ...edit, category: e.target.value })}>
                    {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                  </select>
                </div>
                <div className="fgroup"><label className="flabel">Supplier</label>
                  <select className="field" value={edit.supplier_id} onChange={(e) => setEdit({ ...edit, supplier_id: e.target.value })}>
                    <option value="">Select…</option>
                    {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
              </div>
            </div>
            <div className="modal__actions">
              <button className="btn btn--ghost" onClick={() => setEdit(null)}>Cancel</button>
              <button className="btn btn--primary" onClick={save}>Save product</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
