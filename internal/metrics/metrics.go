package metrics

import (
	"time"

	"supplytrack/internal/models"
	"supplytrack/internal/store"
)

type Bucket struct {
	Label string `json:"label"`
	Count int    `json:"count"`
	Tone  string `json:"tone"`
}

type SupplierStat struct {
	Name      string `json:"name"`
	Shipments int    `json:"shipments"`
	OnTime    int    `json:"on_time"`
	Delayed   int    `json:"delayed"`
}

type Dashboard struct {
	Shipments   int            `json:"shipments"`
	Active      int            `json:"active"`
	Delivered   int            `json:"delivered"`
	Delayed     int            `json:"delayed"`
	Suppliers   int            `json:"suppliers"`
	Products    int            `json:"products"`
	OnTimeRate  int            `json:"on_time_rate"`
	OpenAlerts  int            `json:"open_alerts"`
	Pipeline    []Bucket       `json:"pipeline"`
	StatusMix   []Bucket       `json:"status_mix"`
	DelayTrend  []TrendPoint   `json:"delay_trend"`
	TopSuppliers []SupplierStat `json:"top_suppliers"`
}

type TrendPoint struct {
	Label     string `json:"label"`
	Delivered int    `json:"delivered"`
	Delayed   int    `json:"delayed"`
}

var statusTone = map[string]string{"ordered": "order", "shipped": "shipped", "in_transit": "transit", "delivered": "delivered"}

func Compute(st *store.Store) Dashboard {
	ships := st.Shipments()
	byStatus := map[string]int{"ordered": 0, "shipped": 0, "in_transit": 0, "delivered": 0}
	delayed, deliveredOnTime, deliveredTotal := 0, 0, 0
	supStats := map[string]*SupplierStat{}

	for _, s := range ships {
		byStatus[s.Status]++
		if s.Delayed && s.Status != "delivered" {
			delayed++
		}
		if s.Status == "delivered" {
			deliveredTotal++
			if s.DeliveredAt != nil && !s.DeliveredAt.After(s.ETA) {
				deliveredOnTime++
			}
		}
		sup := st.Supplier(s.SupplierID)
		name := "Unknown"
		if sup != nil {
			name = sup.Name
		}
		ss := supStats[s.SupplierID]
		if ss == nil {
			ss = &SupplierStat{Name: name}
			supStats[s.SupplierID] = ss
		}
		ss.Shipments++
		if s.Delayed && s.Status != "delivered" {
			ss.Delayed++
		} else if s.Status == "delivered" && s.DeliveredAt != nil && !s.DeliveredAt.After(s.ETA) {
			ss.OnTime++
		}
	}

	pipeline := make([]Bucket, 0, 4)
	for _, p := range models.Pipeline {
		pipeline = append(pipeline, Bucket{Label: p, Count: byStatus[p], Tone: statusTone[p]})
	}
	statusMix := []Bucket{
		{Label: "Ordered", Count: byStatus["ordered"], Tone: "order"},
		{Label: "Shipped", Count: byStatus["shipped"], Tone: "shipped"},
		{Label: "In transit", Count: byStatus["in_transit"], Tone: "transit"},
		{Label: "Delivered", Count: byStatus["delivered"], Tone: "delivered"},
		{Label: "Delayed", Count: delayed, Tone: "delayed"},
	}

	// delay trend: last 7 days deliveries vs delay alerts
	trend := make([]TrendPoint, 0, 7)
	now := time.Now()
	for i := 6; i >= 0; i-- {
		day := now.AddDate(0, 0, -i)
		key := day.Format("2006-01-02")
		tp := TrendPoint{Label: day.Format("Mon")}
		for _, s := range ships {
			if s.DeliveredAt != nil && s.DeliveredAt.Format("2006-01-02") == key {
				tp.Delivered++
			}
		}
		for _, a := range st.Alerts(0) {
			if a.At.Format("2006-01-02") == key {
				tp.Delayed++
			}
		}
		trend = append(trend, tp)
	}

	top := topSuppliers(supStats)
	active := len(ships) - byStatus["delivered"]
	rate := 100
	if deliveredTotal > 0 {
		rate = int(float64(deliveredOnTime) / float64(deliveredTotal) * 100)
	}

	return Dashboard{
		Shipments: len(ships), Active: active, Delivered: byStatus["delivered"], Delayed: delayed,
		Suppliers: len(st.Suppliers()), Products: len(st.Products()), OnTimeRate: rate,
		OpenAlerts: st.OpenAlertCount(), Pipeline: pipeline, StatusMix: statusMix,
		DelayTrend: trend, TopSuppliers: top,
	}
}

func topSuppliers(m map[string]*SupplierStat) []SupplierStat {
	out := make([]SupplierStat, 0, len(m))
	for _, v := range m {
		out = append(out, *v)
	}
	for i := 0; i < len(out); i++ {
		for j := i + 1; j < len(out); j++ {
			if out[j].Shipments > out[i].Shipments {
				out[i], out[j] = out[j], out[i]
			}
		}
	}
	if len(out) > 6 {
		out = out[:6]
	}
	return out
}
