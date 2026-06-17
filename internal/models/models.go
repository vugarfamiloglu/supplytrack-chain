package models

import "time"

// Status pipeline: ordered → shipped → in_transit → delivered.
var Pipeline = []string{"ordered", "shipped", "in_transit", "delivered"}

type Supplier struct {
	ID           string    `json:"id"`
	Name         string    `json:"name"`
	Country      string    `json:"country"`
	Category     string    `json:"category"`
	Reliability  int       `json:"reliability"` // 0–100
	LeadTimeDays int       `json:"lead_time_days"`
	CreatedAt    time.Time `json:"created_at"`
}

type Product struct {
	ID         string    `json:"id"`
	SKU        string    `json:"sku"`
	Name       string    `json:"name"`
	Category   string    `json:"category"`
	SupplierID string    `json:"supplier_id"`
	Unit       string    `json:"unit"`
	CreatedAt  time.Time `json:"created_at"`
}

type Shipment struct {
	ID          string     `json:"id"`
	Ref         string     `json:"ref"`
	ProductID   string     `json:"product_id"`
	SupplierID  string     `json:"supplier_id"`
	Qty         int        `json:"qty"`
	Status      string     `json:"status"`
	Delayed     bool       `json:"delayed"`
	Origin      string     `json:"origin"`
	Destination string     `json:"destination"`
	Lane        string     `json:"lane"`
	OrderedAt   time.Time  `json:"ordered_at"`
	ETA         time.Time  `json:"eta"`
	DeliveredAt *time.Time `json:"delivered_at,omitempty"`
	Progress    int        `json:"progress"`
	UpdatedAt   time.Time  `json:"updated_at"`
}

type Event struct {
	ID          string    `json:"id"`
	ShipmentID  string    `json:"shipment_id"`
	ShipmentRef string    `json:"shipment_ref"`
	Type        string    `json:"type"` // created | status | delay | delivered | note
	Status      string    `json:"status"`
	Message     string    `json:"message"`
	At          time.Time `json:"at"`
}

type Alert struct {
	ID          string    `json:"id"`
	ShipmentID  string    `json:"shipment_id"`
	ShipmentRef string    `json:"shipment_ref"`
	Level       string    `json:"level"` // warning | critical
	Type        string    `json:"type"`  // delay
	Message     string    `json:"message"`
	Acked       bool      `json:"acked"`
	At          time.Time `json:"at"`
}

type Settings struct {
	SlackWebhookEnc string `json:"slack_webhook_enc"`
	DelayGraceHours int    `json:"delay_grace_hours"`
}
