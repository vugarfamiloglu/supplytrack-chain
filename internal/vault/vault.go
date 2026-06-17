package vault

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"encoding/base64"
	"io"
	"os"
	"path/filepath"
	"strings"
)

var key []byte

// Init loads or generates the 32-byte AES-256-GCM master key.
func Init(dataDir, configured string) {
	if configured != "" {
		if k, err := base64.StdEncoding.DecodeString(configured); err == nil && len(k) == 32 {
			key = k
			return
		}
	}
	_ = os.MkdirAll(dataDir, 0o755)
	path := filepath.Join(dataDir, ".vault-key")
	if b, err := os.ReadFile(path); err == nil {
		if k, err := base64.StdEncoding.DecodeString(strings.TrimSpace(string(b))); err == nil && len(k) == 32 {
			key = k
			return
		}
	}
	key = make([]byte, 32)
	_, _ = rand.Read(key)
	_ = os.WriteFile(path, []byte(base64.StdEncoding.EncodeToString(key)), 0o600)
}

func Encrypt(plain string) string {
	if plain == "" {
		return ""
	}
	block, _ := aes.NewCipher(key)
	gcm, _ := cipher.NewGCM(block)
	nonce := make([]byte, gcm.NonceSize())
	_, _ = io.ReadFull(rand.Reader, nonce)
	ct := gcm.Seal(nonce, nonce, []byte(plain), nil)
	return base64.StdEncoding.EncodeToString(ct)
}

func Decrypt(blob string) string {
	if blob == "" {
		return ""
	}
	raw, err := base64.StdEncoding.DecodeString(blob)
	if err != nil {
		return ""
	}
	block, _ := aes.NewCipher(key)
	gcm, _ := cipher.NewGCM(block)
	if len(raw) < gcm.NonceSize() {
		return ""
	}
	nonce, ct := raw[:gcm.NonceSize()], raw[gcm.NonceSize():]
	pt, err := gcm.Open(nil, nonce, ct, nil)
	if err != nil {
		return ""
	}
	return string(pt)
}

func Mask(v string) string {
	if v == "" {
		return ""
	}
	if len(v) <= 8 {
		return strings.Repeat("•", len(v))
	}
	return v[:4] + strings.Repeat("•", 8) + v[len(v)-4:]
}
