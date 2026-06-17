package sim

import (
	"fmt"
	"math/rand"
	"time"

	"supplytrack/internal/logbus"
	"supplytrack/internal/metrics"
	"supplytrack/internal/models"
	"supplytrack/internal/store"
	"supplytrack/internal/sse"
)

type Engine struct {
	st   *store.Store
	hub  *sse.Hub
	tick time.Duration
	rng  *rand.Rand
}

func New(st *store.Store, hub *sse.Hub, tickSeconds int) *Engine {
	if tickSeconds < 2 {
		tickSeconds = 2
	}
	return &Engine{st: st, hub: hub, tick: time.Duration(tickSeconds) * time.Second, rng: rand.New(rand.NewSource(time.Now().UnixNano()))}
}

func (e *Engine) Start() {
	go func() {
		t := time.NewTicker(e.tick)
		for range t.C {
			e.step()
		}
	}()
	logbus.Log("info", "simulator", fmt.Sprintf("Live tracking simulator armed (%s/tick)", e.tick))
}

func nextStatus(s string) string {
	for i, p := range models.Pipeline {
		if p == s && i+1 < len(models.Pipeline) {
			return models.Pipeline[i+1]
		}
	}
	return s
}

func (e *Engine) step() {
	changed := false
	grace := time.Duration(e.st.Settings().DelayGraceHours) * time.Hour

	for _, sh := range e.st.Shipments() {
		if sh.Status == "delivered" {
			continue
		}
		moved := false

		// occasional disruption
		if e.rng.Float64() < 0.06 {
			sh.ETA = sh.ETA.Add(time.Duration(e.rng.Intn(36)+12) * time.Hour)
			e.addEvent(sh, "delay", sh.Status, pick(e.rng, []string{"Customs hold at port", "Weather delay en route", "Carrier rescheduled departure", "Warehouse congestion"}))
			moved = true
		}

		// progress within the current leg
		sh.Progress += e.rng.Intn(18) + 9
		if sh.Progress >= 100 {
			sh.Progress = 0
			nx := nextStatus(sh.Status)
			if nx == "delivered" {
				now := time.Now()
				sh.Status = "delivered"
				sh.DeliveredAt = &now
				sh.Progress = 100
				e.addEvent(sh, "delivered", "delivered", fmt.Sprintf("Delivered to %s", sh.Destination))
			} else {
				sh.Status = nx
				e.addEvent(sh, "status", nx, statusMsg(nx, sh))
			}
			moved = true
		}

		// delay detection
		if sh.Status != "delivered" && time.Now().After(sh.ETA.Add(grace)) && !sh.Delayed {
			sh.Delayed = true
			e.raiseAlert(sh, "critical", fmt.Sprintf("%s is past its ETA and still %s", sh.Ref, label(sh.Status)))
			e.addEvent(sh, "delay", sh.Status, "Shipment flagged delayed — ETA breached")
			moved = true
		}

		if moved {
			sh.UpdatedAt = time.Now()
			e.st.SaveShipment(sh)
			changed = true
		}
	}

	// keep the board alive: re-order when in-flight volume runs low
	if e.st.ActiveCount() < 10 {
		for i := 0; i < e.rng.Intn(2)+1; i++ {
			e.injectOrder()
		}
		changed = true
	}
	e.st.PruneDelivered(90)

	if changed {
		e.hub.Broadcast("metrics", metrics.Compute(e.st))
		e.hub.Broadcast("rev", map[string]int64{"t": time.Now().UnixMilli()})
	}
}

var destinations = []string{"Baku AZ", "Ganja AZ", "Sumqayit AZ", "Tbilisi GE", "Poti GE"}

// injectOrder creates a fresh purchase order from a random product/supplier.
func (e *Engine) injectOrder() {
	products := e.st.Products()
	if len(products) == 0 {
		return
	}
	p := products[e.rng.Intn(len(products))]
	lead, origin := 14, "Origin"
	if sup := e.st.Supplier(p.SupplierID); sup != nil {
		if sup.LeadTimeDays > 0 {
			lead = sup.LeadTimeDays
		}
		origin = sup.Country
	}
	now := time.Now()
	dest := destinations[e.rng.Intn(len(destinations))]
	sh := &models.Shipment{
		ID: store.NewID(), Ref: fmt.Sprintf("SHP-%d", 5200+e.rng.Intn(4000)),
		ProductID: p.ID, SupplierID: p.SupplierID, Qty: (e.rng.Intn(20) + 1) * 25,
		Status: "ordered", Origin: origin, Destination: dest,
		Lane: origin + " → " + dest, OrderedAt: now, ETA: now.AddDate(0, 0, lead),
		Progress: 0, UpdatedAt: now,
	}
	e.st.SaveShipment(sh)
	e.addEvent(sh, "created", "ordered", "Purchase order created")
}

func (e *Engine) addEvent(sh *models.Shipment, typ, status, msg string) {
	ev := &models.Event{ID: store.NewID(), ShipmentID: sh.ID, ShipmentRef: sh.Ref, Type: typ, Status: status, Message: msg, At: time.Now()}
	e.st.AddEvent(ev)
	e.hub.Broadcast("event", ev)
}

func (e *Engine) raiseAlert(sh *models.Shipment, level, msg string) {
	if e.st.AlertExists(sh.ID) {
		return
	}
	a := &models.Alert{ID: store.NewID(), ShipmentID: sh.ID, ShipmentRef: sh.Ref, Level: level, Type: "delay", Message: msg, At: time.Now()}
	e.st.AddAlert(a)
	e.hub.Broadcast("alert", a)
	logbus.Log("warn", "alert", msg)
}

func statusMsg(status string, sh *models.Shipment) string {
	switch status {
	case "shipped":
		return fmt.Sprintf("Picked up at %s", sh.Origin)
	case "in_transit":
		return fmt.Sprintf("In transit on %s lane", sh.Lane)
	}
	return "Status updated"
}

func label(s string) string {
	switch s {
	case "in_transit":
		return "in transit"
	default:
		return s
	}
}

func pick(rng *rand.Rand, xs []string) string { return xs[rng.Intn(len(xs))] }
