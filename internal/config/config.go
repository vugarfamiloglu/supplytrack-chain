package config

import (
	"bufio"
	"os"
	"strconv"
	"strings"
)

type Config struct {
	Port     int
	Secret   string
	Passcode string
	VaultKey string
	DataDir  string
	SimTick  int
}

func Load() *Config {
	loadDotEnv()
	c := &Config{
		Port:     envInt("PORT", 7300),
		Secret:   env("APP_SECRET", "supplytrack-dev-secret-change-me"),
		Passcode: env("ADMIN_PASSCODE", "track-the-chain"),
		VaultKey: env("VAULT_KEY", ""),
		DataDir:  env("DATA_DIR", "data"),
		SimTick:  envInt("SIM_TICK_SECONDS", 5),
	}
	_ = os.MkdirAll(c.DataDir, 0o755)
	return c
}

func env(k, def string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return def
}

func envInt(k string, def int) int {
	if v := os.Getenv(k); v != "" {
		if n, err := strconv.Atoi(v); err == nil {
			return n
		}
	}
	return def
}

func loadDotEnv() {
	f, err := os.Open(".env")
	if err != nil {
		return
	}
	defer f.Close()
	sc := bufio.NewScanner(f)
	for sc.Scan() {
		line := strings.TrimSpace(sc.Text())
		if line == "" || strings.HasPrefix(line, "#") || !strings.Contains(line, "=") {
			continue
		}
		k, v, _ := strings.Cut(line, "=")
		if os.Getenv(strings.TrimSpace(k)) == "" {
			_ = os.Setenv(strings.TrimSpace(k), strings.TrimSpace(v))
		}
	}
}
