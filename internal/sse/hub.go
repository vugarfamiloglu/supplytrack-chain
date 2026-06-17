package sse

import (
	"encoding/json"
	"fmt"
	"net/http"
	"sync"
)

// Hub fans out server-sent events to all connected control-console clients.
type Hub struct {
	mu      sync.Mutex
	clients map[chan string]bool
}

func New() *Hub { return &Hub{clients: map[chan string]bool{}} }

func (h *Hub) Broadcast(event string, data any) {
	b, _ := json.Marshal(data)
	msg := fmt.Sprintf("event: %s\ndata: %s\n\n", event, b)
	h.mu.Lock()
	for c := range h.clients {
		select {
		case c <- msg:
		default: // drop if the client is slow
		}
	}
	h.mu.Unlock()
}

func (h *Hub) Handler(w http.ResponseWriter, r *http.Request) {
	fl, ok := w.(http.Flusher)
	if !ok {
		http.Error(w, "streaming unsupported", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "text/event-stream")
	w.Header().Set("Cache-Control", "no-cache")
	w.Header().Set("Connection", "keep-alive")

	ch := make(chan string, 32)
	h.mu.Lock()
	h.clients[ch] = true
	h.mu.Unlock()
	defer func() {
		h.mu.Lock()
		delete(h.clients, ch)
		h.mu.Unlock()
	}()

	fmt.Fprint(w, "event: hello\ndata: {}\n\n")
	fl.Flush()

	ctx := r.Context()
	for {
		select {
		case <-ctx.Done():
			return
		case msg := <-ch:
			fmt.Fprint(w, msg)
			fl.Flush()
		}
	}
}
