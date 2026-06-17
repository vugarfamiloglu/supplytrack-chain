package auth

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"net/http"
	"strconv"
	"strings"
	"time"
)

const (
	Cookie = "st_session"
	ttl    = 12 * time.Hour
)

var (
	secret   string
	passcode string
)

func Init(s, p string) { secret, passcode = s, p }

func mac(v string) string {
	m := hmac.New(sha256.New, []byte(secret))
	m.Write([]byte(v))
	return hex.EncodeToString(m.Sum(nil))
}

func VerifyPasscode(in string) bool {
	if in == "" {
		return false
	}
	return hmac.Equal([]byte(mac("pass:"+in)), []byte(mac("pass:"+passcode)))
}

func MakeToken() string {
	v := "auth:" + strconv.FormatInt(time.Now().Add(ttl).Unix(), 10)
	return v + "." + mac(v)
}

func VerifyToken(tok string) bool {
	i := strings.LastIndex(tok, ".")
	if i < 0 {
		return false
	}
	v, sig := tok[:i], tok[i+1:]
	if !hmac.Equal([]byte(sig), []byte(mac(v))) {
		return false
	}
	parts := strings.SplitN(v, ":", 2)
	if len(parts) != 2 {
		return false
	}
	exp, err := strconv.ParseInt(parts[1], 10, 64)
	return err == nil && exp > time.Now().Unix()
}

func IsAuthed(r *http.Request) bool {
	c, err := r.Cookie(Cookie)
	return err == nil && VerifyToken(c.Value)
}

func Issue(w http.ResponseWriter) {
	http.SetCookie(w, &http.Cookie{Name: Cookie, Value: MakeToken(), Path: "/", HttpOnly: true, SameSite: http.SameSiteLaxMode, MaxAge: int(ttl.Seconds())})
}

func Clear(w http.ResponseWriter) {
	http.SetCookie(w, &http.Cookie{Name: Cookie, Value: "", Path: "/", HttpOnly: true, MaxAge: -1})
}
