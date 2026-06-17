package web

import (
	"encoding/json"
	"io"
	"io/fs"
	"net/http"
	"strings"

	"supplytrack/internal/auth"
	"supplytrack/internal/config"
	"supplytrack/internal/logbus"
	"supplytrack/internal/sse"
	"supplytrack/internal/store"
)

// App wires the HTTP layer to the store, the SSE hub and configuration.
type App struct {
	cfg  *config.Config
	st   *store.Store
	hub  *sse.Hub
	dist fs.FS
}

func NewApp(cfg *config.Config, st *store.Store, hub *sse.Hub, dist fs.FS) *App {
	return &App{cfg: cfg, st: st, hub: hub, dist: dist}
}

func (a *App) Handler() http.Handler {
	mux := http.NewServeMux()

	// --- public auth ---
	mux.HandleFunc("POST /api/login", a.login)
	mux.HandleFunc("POST /api/logout", a.logout)
	mux.HandleFunc("GET /api/session", a.session)

	// --- dashboard ---
	mux.HandleFunc("GET /api/dashboard", a.guard(a.dashboard))

	// --- suppliers ---
	mux.HandleFunc("GET /api/suppliers", a.guard(a.listSuppliers))
	mux.HandleFunc("POST /api/suppliers", a.guard(a.createSupplier))
	mux.HandleFunc("PUT /api/suppliers/{id}", a.guard(a.updateSupplier))
	mux.HandleFunc("DELETE /api/suppliers/{id}", a.guard(a.deleteSupplier))

	// --- products ---
	mux.HandleFunc("GET /api/products", a.guard(a.listProducts))
	mux.HandleFunc("POST /api/products", a.guard(a.createProduct))
	mux.HandleFunc("PUT /api/products/{id}", a.guard(a.updateProduct))
	mux.HandleFunc("DELETE /api/products/{id}", a.guard(a.deleteProduct))

	// --- shipments ---
	mux.HandleFunc("GET /api/shipments", a.guard(a.listShipments))
	mux.HandleFunc("POST /api/shipments", a.guard(a.createShipment))
	mux.HandleFunc("GET /api/shipments/{id}", a.guard(a.getShipment))
	mux.HandleFunc("POST /api/shipments/{id}/advance", a.guard(a.advanceShipment))
	mux.HandleFunc("DELETE /api/shipments/{id}", a.guard(a.deleteShipment))

	// --- events / alerts / logs ---
	mux.HandleFunc("GET /api/events", a.guard(a.listEvents))
	mux.HandleFunc("GET /api/alerts", a.guard(a.listAlerts))
	mux.HandleFunc("POST /api/alerts/{id}/ack", a.guard(a.ackAlert))
	mux.HandleFunc("POST /api/alerts/ack-all", a.guard(a.ackAllAlerts))
	mux.HandleFunc("GET /api/logs", a.guard(a.listLogs))

	// --- settings ---
	mux.HandleFunc("GET /api/settings", a.guard(a.getSettings))
	mux.HandleFunc("PUT /api/settings", a.guard(a.saveSettings))
	mux.HandleFunc("POST /api/settings/test-slack", a.guard(a.testSlack))

	// --- live stream + SPA ---
	mux.HandleFunc("GET /events", a.stream)
	mux.HandleFunc("/", a.spa)

	return mux
}

// ---- middleware ----

func (a *App) guard(h http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if !auth.IsAuthed(r) {
			writeErr(w, http.StatusUnauthorized, "unauthorized")
			return
		}
		h(w, r)
	}
}

func (a *App) stream(w http.ResponseWriter, r *http.Request) {
	if !auth.IsAuthed(r) {
		writeErr(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	a.hub.Handler(w, r)
}

// ---- auth handlers ----

func (a *App) login(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Passcode string `json:"passcode"`
	}
	if err := readJSON(r, &body); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid request")
		return
	}
	if !auth.VerifyPasscode(body.Passcode) {
		logbus.Log("warn", "auth", "Rejected login — wrong passcode")
		writeErr(w, http.StatusUnauthorized, "wrong passcode")
		return
	}
	auth.Issue(w)
	logbus.Log("info", "auth", "Operator opened the control room")
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

func (a *App) logout(w http.ResponseWriter, r *http.Request) {
	auth.Clear(w)
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

func (a *App) session(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, map[string]bool{"authed": auth.IsAuthed(r)})
}

// ---- SPA ----

func (a *App) spa(w http.ResponseWriter, r *http.Request) {
	p := strings.TrimPrefix(r.URL.Path, "/")
	if p == "" {
		p = "index.html"
	}
	if f, err := a.dist.Open(p); err == nil {
		f.Close()
		http.ServeFileFS(w, r, a.dist, p)
		return
	}
	// client-side route → index.html
	http.ServeFileFS(w, r, a.dist, "index.html")
}

// ---- helpers ----

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func writeErr(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, map[string]string{"error": msg})
}

func readJSON(r *http.Request, v any) error {
	defer r.Body.Close()
	b, err := io.ReadAll(io.LimitReader(r.Body, 1<<20))
	if err != nil {
		return err
	}
	if len(b) == 0 {
		return nil
	}
	return json.Unmarshal(b, v)
}
