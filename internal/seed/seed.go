package seed

import (
	"fmt"
	"math/rand"
	"time"

	"supplytrack/internal/logbus"
	"supplytrack/internal/models"
	"supplytrack/internal/store"
)

type supSpec struct {
	name, country, category string
	reliability, lead       int
}

type prodSpec struct {
	sku, name, category, unit string
	sup                       int
}

// Run populates the store with a believable logistics dataset on first boot.
func Run(st *store.Store) {
	if !st.IsEmpty() {
		return
	}
	rng := rand.New(rand.NewSource(42))
	now := time.Now()

	supSpecs := []supSpec{
		{"Nordwind Components", "Germany", "Electronics", 94, 12},
		{"Shenzhen BrightParts", "China", "Electronics", 81, 28},
		{"Anatolia Textiles", "Turkey", "Apparel", 88, 16},
		{"Caspian Steelworks", "Azerbaijan", "Raw Materials", 76, 9},
		{"Lyon Précision", "France", "Machinery", 91, 18},
		{"Osaka MicroTech", "Japan", "Electronics", 97, 21},
		{"Gulf Packaging Co", "UAE", "Packaging", 83, 7},
		{"Andes Organics", "Peru", "Food & Beverage", 79, 24},
	}
	supIDs := make([]string, len(supSpecs))
	for i, s := range supSpecs {
		sup := &models.Supplier{
			ID: store.NewID(), Name: s.name, Country: s.country, Category: s.category,
			Reliability: s.reliability, LeadTimeDays: s.lead, CreatedAt: now.AddDate(0, -6, -i),
		}
		st.SaveSupplier(sup)
		supIDs[i] = sup.ID
	}

	prodSpecs := []prodSpec{
		{"EL-1001", "ARM Cortex SoC Board", "Electronics", "unit", 0},
		{"EL-1002", "Lithium Cell Pack 5Ah", "Electronics", "pack", 1},
		{"EL-1003", "OLED Display 6.1\"", "Electronics", "unit", 1},
		{"EL-1004", "Precision Sensor Array", "Electronics", "unit", 5},
		{"AP-2001", "Merino Wool Roll", "Apparel", "roll", 2},
		{"AP-2002", "Technical Shell Fabric", "Apparel", "roll", 2},
		{"RM-3001", "Cold-Rolled Steel Coil", "Raw Materials", "ton", 3},
		{"RM-3002", "Galvanized Sheet", "Raw Materials", "ton", 3},
		{"MC-4001", "CNC Spindle Motor", "Machinery", "unit", 4},
		{"MC-4002", "Hydraulic Actuator", "Machinery", "unit", 4},
		{"EL-1005", "Industrial Microcontroller", "Electronics", "unit", 5},
		{"PK-5001", "Corrugated Box 40×30", "Packaging", "bundle", 6},
		{"PK-5002", "Pallet Wrap Film", "Packaging", "roll", 6},
		{"FB-6001", "Organic Cacao Nibs", "Food & Beverage", "sack", 7},
		{"FB-6002", "Cold-Pressed Maca", "Food & Beverage", "sack", 7},
		{"EL-1006", "RF Antenna Module", "Electronics", "unit", 0},
	}
	prodIDs := make([]string, len(prodSpecs))
	prodSup := make([]int, len(prodSpecs))
	for i, p := range prodSpecs {
		prod := &models.Product{
			ID: store.NewID(), SKU: p.sku, Name: p.name, Category: p.category,
			SupplierID: supIDs[p.sup], Unit: p.unit, CreatedAt: now.AddDate(0, -3, -i),
		}
		st.SaveProduct(prod)
		prodIDs[i] = prod.ID
		prodSup[i] = p.sup
	}

	lanes := []string{"Hamburg → Baku", "Shenzhen → Rotterdam", "Istanbul → Baku", "Le Havre → Poti", "Osaka → Hamburg", "Jebel Ali → Baku", "Callao → Valencia"}
	origins := []string{"Hamburg DE", "Shenzhen CN", "Istanbul TR", "Baku AZ", "Lyon FR", "Osaka JP", "Jebel Ali AE", "Callao PE"}
	dests := []string{"Baku AZ", "Ganja AZ", "Sumqayit AZ", "Tbilisi GE", "Poti GE"}

	// status mix across 30 shipments
	mix := []string{
		"ordered", "ordered", "ordered", "ordered",
		"shipped", "shipped", "shipped", "shipped", "shipped",
		"in_transit", "in_transit", "in_transit", "in_transit", "in_transit", "in_transit", "in_transit",
		"delivered", "delivered", "delivered", "delivered", "delivered", "delivered", "delivered", "delivered", "delivered", "delivered",
		"in_transit", "shipped", "ordered", "in_transit",
	}

	refSeq := 4810
	for i, status := range mix {
		pi := rng.Intn(len(prodIDs))
		si := prodSup[pi]
		lead := supSpecs[si].lead
		orderedAgo := rng.Intn(40) + 3
		orderedAt := now.AddDate(0, 0, -orderedAgo)
		eta := orderedAt.AddDate(0, 0, lead)
		refSeq++
		sh := &models.Shipment{
			ID: store.NewID(), Ref: fmt.Sprintf("SHP-%d", refSeq),
			ProductID: prodIDs[pi], SupplierID: supIDs[si],
			Qty:    (rng.Intn(20) + 1) * 25,
			Status: status, Origin: origins[si], Destination: dests[rng.Intn(len(dests))],
			Lane: lanes[rng.Intn(len(lanes))], OrderedAt: orderedAt, ETA: eta,
			Progress: 0, UpdatedAt: now,
		}

		switch status {
		case "ordered":
			sh.Progress = rng.Intn(30)
		case "shipped":
			sh.Progress = rng.Intn(60) + 10
		case "in_transit":
			sh.Progress = rng.Intn(70) + 20
			if eta.Before(now) {
				sh.Delayed = true
				sh.ETA = now.AddDate(0, 0, rng.Intn(4)-6) // ETA in the past
			}
		case "delivered":
			late := rng.Float64() < 0.25
			d := eta.AddDate(0, 0, 0)
			if late {
				d = eta.Add(time.Duration(rng.Intn(72)+12) * time.Hour)
			} else {
				d = eta.Add(-time.Duration(rng.Intn(36)) * time.Hour)
			}
			if d.After(now) {
				d = now.Add(-time.Duration(rng.Intn(48)) * time.Hour)
			}
			sh.DeliveredAt = &d
			sh.Progress = 100
		}
		st.SaveShipment(sh)
		seedEvents(st, sh, now, rng)

		if sh.Delayed {
			st.AddAlert(&models.Alert{
				ID: store.NewID(), ShipmentID: sh.ID, ShipmentRef: sh.Ref,
				Level: "critical", Type: "delay",
				Message: fmt.Sprintf("%s is past its ETA and still in transit", sh.Ref),
				At:      now.Add(-time.Duration(rng.Intn(20)+1) * time.Hour),
			})
		}
		_ = i
	}

	logbus.Log("info", "seed", "Loaded demo supply chain — 8 suppliers, 16 products, 30 shipments")
}

func seedEvents(st *store.Store, sh *models.Shipment, now time.Time, rng *rand.Rand) {
	add := func(typ, status, msg string, at time.Time) {
		st.AddEvent(&models.Event{ID: store.NewID(), ShipmentID: sh.ID, ShipmentRef: sh.Ref, Type: typ, Status: status, Message: msg, At: at})
	}
	add("created", "ordered", "Purchase order created", sh.OrderedAt)
	reached := indexOf(sh.Status)
	t := sh.OrderedAt
	for s := 1; s <= reached; s++ {
		t = t.Add(time.Duration(rng.Intn(48)+12) * time.Hour)
		st1 := models.Pipeline[s]
		switch st1 {
		case "shipped":
			add("status", st1, "Picked up at "+sh.Origin, t)
		case "in_transit":
			add("status", st1, "In transit on "+sh.Lane+" lane", t)
		case "delivered":
			when := t
			if sh.DeliveredAt != nil {
				when = *sh.DeliveredAt
			}
			add("delivered", st1, "Delivered to "+sh.Destination, when)
		}
	}
	if sh.Delayed {
		add("delay", sh.Status, "Shipment flagged delayed — ETA breached", now.Add(-time.Duration(rng.Intn(20)+1)*time.Hour))
	}
}

func indexOf(status string) int {
	for i, p := range models.Pipeline {
		if p == status {
			return i
		}
	}
	return 0
}
