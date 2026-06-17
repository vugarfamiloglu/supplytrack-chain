package store

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"os"
	"path/filepath"
	"sort"
	"sync"
	"time"

	"supplytrack/internal/models"
)

const (
	capEvents = 1200
	capAlerts = 300
)

func NewID() string {
	b := make([]byte, 8)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}

type dbFile struct {
	Suppliers map[string]*models.Supplier `json:"suppliers"`
	Products  map[string]*models.Product  `json:"products"`
	Shipments map[string]*models.Shipment `json:"shipments"`
	Events    []*models.Event             `json:"events"`
	Alerts    []*models.Alert             `json:"alerts"`
	Settings  *models.Settings            `json:"settings"`
}

type Store struct {
	mu   sync.RWMutex
	path string
	d    dbFile
}

func New(dir string) *Store {
	s := &Store{path: filepath.Join(dir, "db.json")}
	s.d = dbFile{
		Suppliers: map[string]*models.Supplier{},
		Products:  map[string]*models.Product{},
		Shipments: map[string]*models.Shipment{},
		Settings:  &models.Settings{DelayGraceHours: 12},
	}
	if b, err := os.ReadFile(s.path); err == nil {
		_ = json.Unmarshal(b, &s.d)
		if s.d.Suppliers == nil {
			s.d.Suppliers = map[string]*models.Supplier{}
		}
		if s.d.Products == nil {
			s.d.Products = map[string]*models.Product{}
		}
		if s.d.Shipments == nil {
			s.d.Shipments = map[string]*models.Shipment{}
		}
		if s.d.Settings == nil {
			s.d.Settings = &models.Settings{DelayGraceHours: 12}
		}
	}
	return s
}

func (s *Store) persist() {
	if b, err := json.MarshalIndent(s.d, "", "  "); err == nil {
		_ = os.WriteFile(s.path, b, 0o600)
	}
}

// ---- suppliers ----
func (s *Store) Suppliers() []*models.Supplier {
	s.mu.RLock()
	defer s.mu.RUnlock()
	out := make([]*models.Supplier, 0, len(s.d.Suppliers))
	for _, v := range s.d.Suppliers {
		out = append(out, v)
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Name < out[j].Name })
	return out
}
func (s *Store) Supplier(id string) *models.Supplier {
	s.mu.RLock()
	defer s.mu.RUnlock()
	return s.d.Suppliers[id]
}
func (s *Store) SaveSupplier(v *models.Supplier) {
	s.mu.Lock()
	s.d.Suppliers[v.ID] = v
	s.persist()
	s.mu.Unlock()
}
func (s *Store) DeleteSupplier(id string) {
	s.mu.Lock()
	delete(s.d.Suppliers, id)
	s.persist()
	s.mu.Unlock()
}

// ---- products ----
func (s *Store) Products() []*models.Product {
	s.mu.RLock()
	defer s.mu.RUnlock()
	out := make([]*models.Product, 0, len(s.d.Products))
	for _, v := range s.d.Products {
		out = append(out, v)
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Name < out[j].Name })
	return out
}
func (s *Store) Product(id string) *models.Product {
	s.mu.RLock()
	defer s.mu.RUnlock()
	return s.d.Products[id]
}
func (s *Store) SaveProduct(v *models.Product) {
	s.mu.Lock()
	s.d.Products[v.ID] = v
	s.persist()
	s.mu.Unlock()
}
func (s *Store) DeleteProduct(id string) {
	s.mu.Lock()
	delete(s.d.Products, id)
	s.persist()
	s.mu.Unlock()
}

// ---- shipments ----
func (s *Store) Shipments() []*models.Shipment {
	s.mu.RLock()
	defer s.mu.RUnlock()
	out := make([]*models.Shipment, 0, len(s.d.Shipments))
	for _, v := range s.d.Shipments {
		out = append(out, v)
	}
	sort.Slice(out, func(i, j int) bool { return out[i].OrderedAt.After(out[j].OrderedAt) })
	return out
}
func (s *Store) Shipment(id string) *models.Shipment {
	s.mu.RLock()
	defer s.mu.RUnlock()
	return s.d.Shipments[id]
}
func (s *Store) SaveShipment(v *models.Shipment) {
	s.mu.Lock()
	s.d.Shipments[v.ID] = v
	s.persist()
	s.mu.Unlock()
}
func (s *Store) DeleteShipment(id string) {
	s.mu.Lock()
	delete(s.d.Shipments, id)
	s.persist()
	s.mu.Unlock()
}

// ---- events ----
func (s *Store) AddEvent(e *models.Event) {
	s.mu.Lock()
	s.d.Events = append([]*models.Event{e}, s.d.Events...)
	if len(s.d.Events) > capEvents {
		s.d.Events = s.d.Events[:capEvents]
	}
	s.persist()
	s.mu.Unlock()
}
func (s *Store) Events(limit int) []*models.Event {
	s.mu.RLock()
	defer s.mu.RUnlock()
	if limit <= 0 || limit > len(s.d.Events) {
		limit = len(s.d.Events)
	}
	out := make([]*models.Event, limit)
	copy(out, s.d.Events[:limit])
	return out
}
func (s *Store) ShipmentEvents(shipmentID string) []*models.Event {
	s.mu.RLock()
	defer s.mu.RUnlock()
	out := []*models.Event{}
	for _, e := range s.d.Events {
		if e.ShipmentID == shipmentID {
			out = append(out, e)
		}
	}
	return out
}

// ---- alerts ----
func (s *Store) AddAlert(a *models.Alert) {
	s.mu.Lock()
	s.d.Alerts = append([]*models.Alert{a}, s.d.Alerts...)
	if len(s.d.Alerts) > capAlerts {
		s.d.Alerts = s.d.Alerts[:capAlerts]
	}
	s.persist()
	s.mu.Unlock()
}
func (s *Store) Alerts(limit int) []*models.Alert {
	s.mu.RLock()
	defer s.mu.RUnlock()
	if limit <= 0 || limit > len(s.d.Alerts) {
		limit = len(s.d.Alerts)
	}
	out := make([]*models.Alert, limit)
	copy(out, s.d.Alerts[:limit])
	return out
}
func (s *Store) OpenAlertCount() int {
	s.mu.RLock()
	defer s.mu.RUnlock()
	n := 0
	for _, a := range s.d.Alerts {
		if !a.Acked {
			n++
		}
	}
	return n
}
func (s *Store) AlertExists(shipmentID string) bool {
	s.mu.RLock()
	defer s.mu.RUnlock()
	for _, a := range s.d.Alerts {
		if a.ShipmentID == shipmentID && !a.Acked {
			return true
		}
	}
	return false
}
func (s *Store) AckAlert(id string) {
	s.mu.Lock()
	for _, a := range s.d.Alerts {
		if a.ID == id {
			a.Acked = true
		}
	}
	s.persist()
	s.mu.Unlock()
}
func (s *Store) AckAll() {
	s.mu.Lock()
	for _, a := range s.d.Alerts {
		a.Acked = true
	}
	s.persist()
	s.mu.Unlock()
}

// ---- settings ----
func (s *Store) Settings() models.Settings {
	s.mu.RLock()
	defer s.mu.RUnlock()
	return *s.d.Settings
}
func (s *Store) SaveSettings(v *models.Settings) {
	s.mu.Lock()
	s.d.Settings = v
	s.persist()
	s.mu.Unlock()
}

func (s *Store) IsEmpty() bool {
	s.mu.RLock()
	defer s.mu.RUnlock()
	return len(s.d.Shipments) == 0
}

// ActiveCount returns the number of shipments not yet delivered.
func (s *Store) ActiveCount() int {
	s.mu.RLock()
	defer s.mu.RUnlock()
	n := 0
	for _, sh := range s.d.Shipments {
		if sh.Status != "delivered" {
			n++
		}
	}
	return n
}

// PruneDelivered keeps the most recent N delivered shipments and drops the rest
// so the in-memory board stays bounded over long-running sessions.
func (s *Store) PruneDelivered(keep int) {
	s.mu.Lock()
	defer s.mu.Unlock()
	type rec struct {
		id string
		at time.Time
	}
	var done []rec
	for id, sh := range s.d.Shipments {
		if sh.Status == "delivered" {
			at := sh.UpdatedAt
			if sh.DeliveredAt != nil {
				at = *sh.DeliveredAt
			}
			done = append(done, rec{id, at})
		}
	}
	if len(done) <= keep {
		return
	}
	sort.Slice(done, func(i, j int) bool { return done[i].at.Before(done[j].at) })
	for _, r := range done[:len(done)-keep] {
		delete(s.d.Shipments, r.id)
	}
	s.persist()
}
