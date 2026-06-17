package web

import (
	"fmt"
	"net/http"
	"strings"
	"time"

	"supplytrack/internal/logbus"
	"supplytrack/internal/metrics"
	"supplytrack/internal/models"
	"supplytrack/internal/store"
)

// ShipmentView is a shipment enriched with product + supplier names for the UI.
type ShipmentView struct {
	*models.Shipment
	ProductName  string `json:"product_name"`
	ProductSKU   string `json:"product_sku"`
	SupplierName string `json:"supplier_name"`
}

func (a *App) view(sh *models.Shipment) ShipmentView {
	v := ShipmentView{Shipment: sh, ProductName: "—", SupplierName: "—"}
	if p := a.st.Product(sh.ProductID); p != nil {
		v.ProductName, v.ProductSKU = p.Name, p.SKU
	}
	if s := a.st.Supplier(sh.SupplierID); s != nil {
		v.SupplierName = s.Name
	}
	return v
}

// ---- suppliers ----

func (a *App) listSuppliers(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, a.st.Suppliers())
}

func (a *App) createSupplier(w http.ResponseWriter, r *http.Request) {
	var b models.Supplier
	if err := readJSON(r, &b); err != nil || strings.TrimSpace(b.Name) == "" {
		writeErr(w, http.StatusBadRequest, "name is required")
		return
	}
	b.ID = store.NewID()
	b.CreatedAt = time.Now()
	a.st.SaveSupplier(&b)
	logbus.Log("info", "supplier", "Added supplier "+b.Name)
	writeJSON(w, http.StatusOK, b)
}

func (a *App) updateSupplier(w http.ResponseWriter, r *http.Request) {
	cur := a.st.Supplier(r.PathValue("id"))
	if cur == nil {
		writeErr(w, http.StatusNotFound, "supplier not found")
		return
	}
	var b models.Supplier
	if err := readJSON(r, &b); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid request")
		return
	}
	b.ID, b.CreatedAt = cur.ID, cur.CreatedAt
	a.st.SaveSupplier(&b)
	writeJSON(w, http.StatusOK, b)
}

func (a *App) deleteSupplier(w http.ResponseWriter, r *http.Request) {
	a.st.DeleteSupplier(r.PathValue("id"))
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

// ---- products ----

func (a *App) listProducts(w http.ResponseWriter, r *http.Request) {
	type pview struct {
		*models.Product
		SupplierName string `json:"supplier_name"`
	}
	products := a.st.Products()
	out := make([]pview, 0, len(products))
	for _, p := range products {
		name := "—"
		if s := a.st.Supplier(p.SupplierID); s != nil {
			name = s.Name
		}
		out = append(out, pview{Product: p, SupplierName: name})
	}
	writeJSON(w, http.StatusOK, out)
}

func (a *App) createProduct(w http.ResponseWriter, r *http.Request) {
	var b models.Product
	if err := readJSON(r, &b); err != nil || strings.TrimSpace(b.Name) == "" {
		writeErr(w, http.StatusBadRequest, "name is required")
		return
	}
	b.ID = store.NewID()
	b.CreatedAt = time.Now()
	a.st.SaveProduct(&b)
	logbus.Log("info", "product", "Added product "+b.Name)
	writeJSON(w, http.StatusOK, b)
}

func (a *App) updateProduct(w http.ResponseWriter, r *http.Request) {
	cur := a.st.Product(r.PathValue("id"))
	if cur == nil {
		writeErr(w, http.StatusNotFound, "product not found")
		return
	}
	var b models.Product
	if err := readJSON(r, &b); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid request")
		return
	}
	b.ID, b.CreatedAt = cur.ID, cur.CreatedAt
	a.st.SaveProduct(&b)
	writeJSON(w, http.StatusOK, b)
}

func (a *App) deleteProduct(w http.ResponseWriter, r *http.Request) {
	a.st.DeleteProduct(r.PathValue("id"))
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

// ---- shipments ----

func (a *App) listShipments(w http.ResponseWriter, r *http.Request) {
	ships := a.st.Shipments()
	status := r.URL.Query().Get("status")
	out := make([]ShipmentView, 0, len(ships))
	for _, sh := range ships {
		if status == "delayed" && !sh.Delayed {
			continue
		}
		if status != "" && status != "delayed" && sh.Status != status {
			continue
		}
		out = append(out, a.view(sh))
	}
	writeJSON(w, http.StatusOK, out)
}

func (a *App) getShipment(w http.ResponseWriter, r *http.Request) {
	sh := a.st.Shipment(r.PathValue("id"))
	if sh == nil {
		writeErr(w, http.StatusNotFound, "shipment not found")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"shipment": a.view(sh),
		"events":   a.st.ShipmentEvents(sh.ID),
	})
}

type shipmentReq struct {
	Ref         string `json:"ref"`
	ProductID   string `json:"product_id"`
	SupplierID  string `json:"supplier_id"`
	Qty         int    `json:"qty"`
	Origin      string `json:"origin"`
	Destination string `json:"destination"`
	Lane        string `json:"lane"`
	LeadDays    int    `json:"lead_days"`
}

func (a *App) createShipment(w http.ResponseWriter, r *http.Request) {
	var b shipmentReq
	if err := readJSON(r, &b); err != nil || b.ProductID == "" || b.SupplierID == "" {
		writeErr(w, http.StatusBadRequest, "product and supplier are required")
		return
	}
	lead := b.LeadDays
	if lead <= 0 {
		lead = 14
	}
	now := time.Now()
	sh := &models.Shipment{
		ID:          store.NewID(),
		Ref:         nextRef(b.Ref),
		ProductID:   b.ProductID,
		SupplierID:  b.SupplierID,
		Qty:         b.Qty,
		Status:      "ordered",
		Origin:      b.Origin,
		Destination: b.Destination,
		Lane:        b.Lane,
		OrderedAt:   now,
		ETA:         now.AddDate(0, 0, lead),
		Progress:    0,
		UpdatedAt:   now,
	}
	a.st.SaveShipment(sh)
	ev := &models.Event{ID: store.NewID(), ShipmentID: sh.ID, ShipmentRef: sh.Ref, Type: "created", Status: "ordered", Message: "Purchase order created", At: now}
	a.st.AddEvent(ev)
	a.hub.Broadcast("event", ev)
	a.hub.Broadcast("metrics", metrics.Compute(a.st))
	a.hub.Broadcast("rev", map[string]int64{"t": now.UnixMilli()})
	logbus.Log("info", "shipment", "Created shipment "+sh.Ref)
	writeJSON(w, http.StatusOK, a.view(sh))
}

// advanceShipment manually pushes a shipment to its next pipeline status.
func (a *App) advanceShipment(w http.ResponseWriter, r *http.Request) {
	sh := a.st.Shipment(r.PathValue("id"))
	if sh == nil {
		writeErr(w, http.StatusNotFound, "shipment not found")
		return
	}
	if sh.Status == "delivered" {
		writeErr(w, http.StatusBadRequest, "shipment already delivered")
		return
	}
	idx := 0
	for i, p := range models.Pipeline {
		if p == sh.Status {
			idx = i
		}
	}
	next := models.Pipeline[idx+1]
	now := time.Now()
	sh.Status = next
	sh.Progress = 0
	sh.UpdatedAt = now
	msg := "Advanced to " + next
	if next == "delivered" {
		sh.DeliveredAt = &now
		sh.Progress = 100
		sh.Delayed = false
		msg = fmt.Sprintf("Delivered to %s", sh.Destination)
	}
	a.st.SaveShipment(sh)
	ev := &models.Event{ID: store.NewID(), ShipmentID: sh.ID, ShipmentRef: sh.Ref, Type: "status", Status: next, Message: msg, At: now}
	a.st.AddEvent(ev)
	a.hub.Broadcast("event", ev)
	a.hub.Broadcast("metrics", metrics.Compute(a.st))
	a.hub.Broadcast("rev", map[string]int64{"t": now.UnixMilli()})
	logbus.Log("info", "shipment", sh.Ref+": "+msg)
	writeJSON(w, http.StatusOK, a.view(sh))
}

func (a *App) deleteShipment(w http.ResponseWriter, r *http.Request) {
	a.st.DeleteShipment(r.PathValue("id"))
	a.hub.Broadcast("metrics", metrics.Compute(a.st))
	a.hub.Broadcast("rev", map[string]int64{"t": time.Now().UnixMilli()})
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

// ---- events ----

func (a *App) listEvents(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, a.st.Events(80))
}

func nextRef(custom string) string {
	if s := strings.TrimSpace(custom); s != "" {
		return strings.ToUpper(s)
	}
	return "SHP-" + strings.ToUpper(store.NewID()[:6])
}
