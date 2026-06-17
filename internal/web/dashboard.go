package web

import (
	"bytes"
	"encoding/json"
	"net/http"
	"strconv"
	"time"

	"supplytrack/internal/logbus"
	"supplytrack/internal/metrics"
	"supplytrack/internal/models"
	"supplytrack/internal/vault"
)

func (a *App) dashboard(w http.ResponseWriter, r *http.Request) {
	ships := a.st.Shipments()
	recent := make([]ShipmentView, 0, 10)
	for i, sh := range ships {
		if i >= 10 {
			break
		}
		recent = append(recent, a.view(sh))
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"metrics": metrics.Compute(a.st),
		"recent":  recent,
		"feed":    a.st.Events(12),
	})
}

// ---- alerts ----

func (a *App) listAlerts(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, a.st.Alerts(120))
}

func (a *App) ackAlert(w http.ResponseWriter, r *http.Request) {
	a.st.AckAlert(r.PathValue("id"))
	a.hub.Broadcast("metrics", metrics.Compute(a.st))
	logbus.Log("info", "alert", "Acknowledged alert "+r.PathValue("id"))
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

func (a *App) ackAllAlerts(w http.ResponseWriter, r *http.Request) {
	a.st.AckAll()
	a.hub.Broadcast("metrics", metrics.Compute(a.st))
	logbus.Log("info", "alert", "Acknowledged all open alerts")
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

// ---- logs ----

func (a *App) listLogs(w http.ResponseWriter, r *http.Request) {
	after, _ := strconv.Atoi(r.URL.Query().Get("after"))
	writeJSON(w, http.StatusOK, logbus.Recent(after))
}

// ---- settings ----

type settingsView struct {
	SlackConfigured bool   `json:"slack_configured"`
	SlackMasked     string `json:"slack_masked"`
	DelayGraceHours int    `json:"delay_grace_hours"`
}

func (a *App) getSettings(w http.ResponseWriter, r *http.Request) {
	s := a.st.Settings()
	hook := vault.Decrypt(s.SlackWebhookEnc)
	writeJSON(w, http.StatusOK, settingsView{
		SlackConfigured: hook != "",
		SlackMasked:     vault.Mask(hook),
		DelayGraceHours: s.DelayGraceHours,
	})
}

func (a *App) saveSettings(w http.ResponseWriter, r *http.Request) {
	var b struct {
		SlackWebhook    string `json:"slack_webhook"`
		DelayGraceHours int    `json:"delay_grace_hours"`
	}
	if err := readJSON(r, &b); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid request")
		return
	}
	cur := a.st.Settings()
	grace := b.DelayGraceHours
	if grace <= 0 {
		grace = cur.DelayGraceHours
	}
	out := &models.Settings{SlackWebhookEnc: cur.SlackWebhookEnc, DelayGraceHours: grace}
	// only overwrite the webhook when a fresh value is supplied (not the mask)
	if b.SlackWebhook != "" && !containsMaskDot(b.SlackWebhook) {
		out.SlackWebhookEnc = vault.Encrypt(b.SlackWebhook)
	}
	a.st.SaveSettings(out)
	logbus.Log("info", "settings", "Updated alert settings")
	a.getSettings(w, r)
}

func (a *App) testSlack(w http.ResponseWriter, r *http.Request) {
	hook := vault.Decrypt(a.st.Settings().SlackWebhookEnc)
	if hook == "" {
		writeErr(w, http.StatusBadRequest, "no Slack webhook configured")
		return
	}
	payload, _ := json.Marshal(map[string]string{"text": "SupplyTrack Chain — delay alert channel test ✅"})
	client := &http.Client{Timeout: 6 * time.Second}
	resp, err := client.Post(hook, "application/json", bytes.NewReader(payload))
	if err != nil {
		logbus.Log("error", "settings", "Slack test failed: "+err.Error())
		writeErr(w, http.StatusBadGateway, "delivery failed: "+err.Error())
		return
	}
	defer resp.Body.Close()
	logbus.Log("info", "settings", "Sent Slack test ping ("+resp.Status+")")
	writeJSON(w, http.StatusOK, map[string]any{"ok": resp.StatusCode < 300, "status": resp.StatusCode})
}

func containsMaskDot(s string) bool {
	for _, r := range s {
		if r == '•' {
			return true
		}
	}
	return false
}
