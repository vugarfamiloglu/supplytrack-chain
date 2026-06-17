package logbus

import (
	"sync"
	"time"
)

type Line struct {
	ID      int    `json:"id"`
	TS      int64  `json:"ts"`
	Level   string `json:"level"`
	Scope   string `json:"scope"`
	Message string `json:"message"`
}

var (
	mu  sync.Mutex
	buf []Line
	seq int
)

func Log(level, scope, message string) {
	mu.Lock()
	defer mu.Unlock()
	seq++
	buf = append([]Line{{ID: seq, TS: time.Now().UnixMilli(), Level: level, Scope: scope, Message: message}}, buf...)
	if len(buf) > 600 {
		buf = buf[:600]
	}
}

func Recent(after int) []Line {
	mu.Lock()
	defer mu.Unlock()
	out := []Line{}
	for _, l := range buf {
		if l.ID > after {
			out = append(out, l)
		}
		if len(out) >= 300 {
			break
		}
	}
	return out
}
