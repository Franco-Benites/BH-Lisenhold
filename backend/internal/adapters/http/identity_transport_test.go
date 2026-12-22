package http

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"reflect"
	"strconv"
	"strings"
	"testing"
	"time"
)

func TestIdentityClientAddress(t *testing.T) {
	tests := []struct{ name, peer, forwarded, trusted, want string }{
		{"direct peer", "192.0.2.4:1234", "", "", "192.0.2.4"},
		{"spoofed forwarding", "192.0.2.4:1234", "198.51.100.7", "10.0.0.0/8", "192.0.2.4"},
		{"trusted proxy", "10.0.0.2:1234", "198.51.100.7", "10.0.0.0/8", "198.51.100.7"},
		{"mapped prefix and IPv4 peer", "10.0.0.1:443", "198.51.100.4", "::ffff:10.0.0.0/104", "198.51.100.4"},
		{"mapped prefix and mapped peer", "[::ffff:10.0.0.1]:443", "198.51.100.4", "::ffff:10.0.0.0/104", "198.51.100.4"},
		{"trusted IPv6 proxy", "[2001:db8::2]:443", "::ffff:192.0.2.8", "10.0.0.0/8, 2001:db8::/32", "192.0.2.8"},
		{"missing forwarding", "10.0.0.2:1234", "", "10.0.0.0/8", "10.0.0.2"},
		{"untrusted malformed header", "[::ffff:192.0.2.4]:1234", "invalid", "10.0.0.0/8", "192.0.2.4"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			r := httptest.NewRequest("GET", "https://example.test/", nil)
			r.RemoteAddr = tt.peer
			r.Header.Set("X-Forwarded-For", tt.forwarded)
			got, err := identityClientAddress(r, tt.trusted)
			if err != nil || got != tt.want {
				t.Fatalf("got %q, %v; want %q", got, err, tt.want)
			}
		})
	}
}

func TestIdentityRejectsAmbiguousAddresses(t *testing.T) {
	for _, tt := range []struct {
		name, peer, trusted string
		values              []string
	}{
		{"missing port", "10.0.0.2", "", nil},
		{"invalid prefix", "10.0.0.2:80", "broken", nil},
		{"unrestricted prefix", "10.0.0.2:80", "0.0.0.0/0", nil},
		{"unrestricted mapped prefix", "10.0.0.2:80", "::ffff:0.0.0.0/96", []string{"192.0.2.1"}},
		{"multiple headers", "10.0.0.2:80", "10.0.0.0/8", []string{"192.0.2.1", "192.0.2.2"}},
		{"appended chain", "10.0.0.2:80", "10.0.0.0/8", []string{"192.0.2.1, 192.0.2.2"}},
		{"malformed", "10.0.0.2:80", "10.0.0.0/8", []string{"private-value"}},
		{"interface zone", "10.0.0.2:80", "10.0.0.0/8", []string{"fe80::1%private-value"}},
	} {
		t.Run(tt.name, func(t *testing.T) {
			r := httptest.NewRequest(http.MethodGet, "/", nil)
			r.RemoteAddr = tt.peer
			for _, v := range tt.values {
				r.Header.Add("X-Forwarded-For", v)
			}
			if ip, err := identityClientAddress(r, tt.trusted); err == nil || ip != "" || strings.Contains(err.Error(), "private-value") {
				t.Fatal("expected a safe address error without attribution")
			}
		})
	}
}

func TestIdentityErrorResponseIsPrivate(t *testing.T) {
	for status, code := range map[int]string{400: "invalid_request", 503: "identity_unavailable"} {
		t.Run(strconv.Itoa(status), func(t *testing.T) {
			w := httptest.NewRecorder()
			private := "synthetic-password synthetic-token synthetic-seed synthetic-code synthetic-provider-payload synthetic-header"
			var diagnostics bytes.Buffer
			writeIdentityError(w, &diagnostics, status, code, private)
			if diagnostics.Len() == 0 {
				t.Error("missing safe diagnostic")
			}
			for _, value := range strings.Fields(private) {
				if strings.Contains(diagnostics.String(), value) {
					t.Errorf("diagnostic leaked %s", value)
				}
				if strings.Contains(w.Body.String(), value) {
					t.Errorf("response leaked %s", value)
				}
			}
			result := w.Result()
			defer result.Body.Close()
			if result.Header.Get("Cache-Control") != "no-store" {
				t.Error("missing no-store")
			}
			var body map[string]string
			if err := json.Unmarshal(w.Body.Bytes(), &body); err != nil || len(body) != 1 || body["code"] != code {
				t.Error("expected only the safe public error code")
			}
			if result.StatusCode != status {
				t.Errorf("status = %d", result.StatusCode)
			}
		})
	}
}

func TestIdentitySuccessResponseIsNotCached(t *testing.T) {
	w := httptest.NewRecorder()
	writeIdentityJSON(w, 200, map[string]string{"status": "ok"})
	result := w.Result()
	defer result.Body.Close()
	if result.StatusCode != 200 {
		t.Errorf("status = %d", result.StatusCode)
	}
	if result.Header.Get("Cache-Control") != "no-store" {
		t.Error("missing no-store")
	}
	var body map[string]string
	if err := json.Unmarshal(w.Body.Bytes(), &body); err != nil || body["status"] != "ok" {
		t.Error("expected the original successful JSON payload")
	}
}

func TestIdentityRequestShape(t *testing.T) {
	type command struct {
		Stay  identityID `json:"expected_stay_id"`
		Scope string     `json:"scope,omitempty"`
	}
	const valid = `{"expected_stay_id":"00-Ab_x"}`
	atLimit := valid + strings.Repeat(" ", maxIdentityBody-len(valid))
	for _, tt := range []struct {
		name, body, media, encoding string
		want                        command
	}{
		{"opaque ID", atLimit, "application/json; charset=utf-8", "", command{Stay: "00-Ab_x"}},
		{"optional field", `{"scope":"all","expected_stay_id":"007"}`, "application/json", "", command{"007", "all"}},
		{"oversize", atLimit + " ", "application/json", "", command{}},
		{"missing type", valid, "", "", command{}},
		{"wrong type", valid, "text/plain", "", command{}},
		{"wrong charset", valid, "application/json; charset=latin1", "", command{}},
		{"compressed", valid, "application/json", "gzip", command{}},
		{"empty", "", "application/json", "", command{}},
		{"array", "[]", "application/json", "", command{}},
		{"null", "null", "application/json", "", command{}},
		{"missing required", "{}", "application/json", "", command{}},
		{"null field", `{"expected_stay_id":"s","scope":null}`, "application/json", "", command{}},
		{"number", `{"expected_stay_id":7}`, "application/json", "", command{}},
		{"blank", `{"expected_stay_id":" "}`, "application/json", "", command{}},
		{"control", `{"expected_stay_id":"s\n"}`, "application/json", "", command{}},
		{"alternate case", `{"EXPECTED_STAY_ID":"s"}`, "application/json", "", command{}},
		{"unknown", `{"expected_stay_id":"s","private-value":"secret"}`, "application/json", "", command{}},
		{"duplicate", `{"expected_stay_id":"s","\u0065xpected_stay_id":"t"}`, "application/json", "", command{}},
		{"wrong shape", `{"expected_stay_id":"s","scope":{}}`, "application/json", "", command{}},
		{"truncated", `{"expected_stay_id":"s","scope":`, "application/json", "", command{}},
		{"missing end", `{"expected_stay_id":"s"`, "application/json", "", command{}},
		{"trailing value", valid + " {}", "application/json", "", command{}},
		{"trailing junk", valid + " private-value", "application/json", "", command{}},
		{"invalid UTF-8", "{\"expected_stay_id\":\"\xff\"}", "application/json", "", command{}},
	} {
		t.Run(tt.name, func(t *testing.T) {
			r := httptest.NewRequest(http.MethodPost, "/", strings.NewReader(tt.body))
			r.Header.Set("Content-Type", tt.media)
			if tt.encoding != "" {
				r.Header.Set("Content-Encoding", tt.encoding)
			}
			got, err := readIdentityJSON[command](r)
			if tt.want.Stay == "" {
				if err == nil || err.Error() != "invalid_request" || got != (command{}) {
					t.Fatal("expected a safe error and no partially decoded request")
				}
			} else if err != nil || got != tt.want {
				t.Fatalf("got %+v, %v", got, err)
			}
		})
	}
}

func TestIdentityEmptyCommand(t *testing.T) {
	r := httptest.NewRequest(http.MethodPost, "/", strings.NewReader("{}"))
	r.Header.Set("Content-Type", "application/json")
	if _, err := readIdentityJSON[struct{}](r); err != nil {
		t.Fatal(err)
	}
}

func TestIdentityCommandSchema(t *testing.T) {
	newRequest := func(body string) *http.Request {
		r := httptest.NewRequest(http.MethodPost, "/", strings.NewReader(body))
		r.Header.Set("Content-Type", "application/json")
		return r
	}
	t.Run("reject non snake case tag", func(t *testing.T) {
		type command struct {
			Version int `json:"expectedVersion"`
		}
		if _, err := readIdentityJSON[command](newRequest(`{"expectedVersion":1}`)); err == nil {
			t.Fatal("accepted a camelCase tag")
		}
	})
	t.Run("reject nested fields", func(t *testing.T) {
		type command struct {
			Scope map[string]string `json:"scope"`
		}
		if _, err := readIdentityJSON[command](newRequest(`{"scope":{"role":"admin"}}`)); err == nil {
			t.Fatal("accepted a nested object in a flat command")
		}
	})
	t.Run("preserve exact version and explicit false", func(t *testing.T) {
		type command struct {
			Version int64 `json:"expected_version"`
			Confirm bool  `json:"confirm_end"`
		}
		got, err := readIdentityJSON[command](newRequest(`{"expected_version":9007199254740993,"confirm_end":false}`))
		if err != nil || got.Version != 9007199254740993 || got.Confirm {
			t.Fatal("lost the submitted version or confirmation")
		}
	})
}

func TestIdentityFieldErrors(t *testing.T) {
	for _, tt := range []struct {
		name   string
		status int
		code   string
		fields []string
		want   string
	}{
		{"public fields only", 422, "invalid_stay_date", []string{"move_out_date", "synthetic_secret", "move_out_date"}, `{"code":"invalid_stay_date","fields":["move_out_date"]}`},
		{"unknown names", 400, "invalid_request", []string{"synthetic_secret"}, `{"code":"invalid_request"}`},
		{"no credential hints", 401, "invalid_credentials", []string{"password"}, `{"code":"invalid_credentials"}`},
		{"private code", 503, "synthetic_secret", nil, `{"code":"identity_unavailable"}`},
	} {
		t.Run(tt.name, func(t *testing.T) {
			w := httptest.NewRecorder()
			var log bytes.Buffer
			writeIdentityError(w, &log, tt.status, tt.code, "synthetic_secret", tt.fields...)
			var got, want any
			if json.Unmarshal(w.Body.Bytes(), &got) != nil || json.Unmarshal([]byte(tt.want), &want) != nil || !reflect.DeepEqual(got, want) || w.Code != tt.status {
				t.Fatalf("unexpected response %d %s", w.Code, w.Body)
			}
			if strings.Contains(log.String(), "synthetic_secret") || strings.Contains(log.String(), "password") {
				t.Fatal("unsafe diagnostic")
			}
		})
	}
}

func TestIdentityResponseFormats(t *testing.T) {
	w := httptest.NewRecorder()
	writeIdentityJSON(w, 202, struct {
		Attempt identityID `json:"attempt_id"`
		Expires time.Time  `json:"expires_at"`
	}{"0007", time.Date(2026, 12, 16, 13, 0, 1, 0, time.FixedZone("Lima", -5*3600))})
	if w.Code != 202 || w.Header().Get("Content-Type") != "application/json" || strings.TrimSpace(w.Body.String()) != `{"attempt_id":"0007","expires_at":"2026-12-16T13:00:01-05:00"}` {
		t.Fatalf("unexpected response %v", w)
	}

	w = httptest.NewRecorder()
	writeIdentityJSON(w, 204, nil)
	if w.Code != 204 || w.Body.Len() != 0 || w.Header().Get("Cache-Control") != "no-store" || w.Header().Get("Content-Type") != "" {
		t.Fatal("expected an empty uncached response")
	}

	w = httptest.NewRecorder()
	writeIdentityJSON(w, 200, map[string]any{"password": "synthetic_secret", "unencodable": make(chan int)})
	if w.Code != 503 || strings.TrimSpace(w.Body.String()) != `{"code":"identity_unavailable"}` || w.Header().Get("Cache-Control") != "no-store" {
		t.Fatal("encoding failure should withhold the private response")
	}
}
