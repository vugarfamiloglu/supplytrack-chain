package main

import (
	"embed"
	"fmt"
	"io/fs"
	"log"
	"net/http"
	"strconv"

	"supplytrack/internal/auth"
	"supplytrack/internal/config"
	"supplytrack/internal/logbus"
	"supplytrack/internal/seed"
	"supplytrack/internal/sim"
	"supplytrack/internal/sse"
	"supplytrack/internal/store"
	"supplytrack/internal/vault"
	"supplytrack/internal/web"
)

//go:embed all:web/dist
var distFS embed.FS

func main() {
	cfg := config.Load()
	vault.Init(cfg.DataDir, cfg.VaultKey)
	auth.Init(cfg.Secret, cfg.Passcode)

	st := store.New(cfg.DataDir)
	seed.Run(st)

	hub := sse.New()
	engine := sim.New(st, hub, cfg.SimTick)
	engine.Start()

	dist, err := fs.Sub(distFS, "web/dist")
	if err != nil {
		log.Fatal(err)
	}

	app := web.NewApp(cfg, st, hub, dist)
	addr := ":" + strconv.Itoa(cfg.Port)
	logbus.Log("info", "server", "SupplyTrack Chain control room online on "+addr)
	fmt.Printf("\n  SupplyTrack Chain  →  http://localhost%s\n  passcode: %s\n\n", addr, cfg.Passcode)
	if err := http.ListenAndServe(addr, app.Handler()); err != nil {
		log.Fatal(err)
	}
}
