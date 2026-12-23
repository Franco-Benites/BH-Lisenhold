package main

import (
	"bytes"
	identityhttp "github.com/Franco-Benites/BH-Lisenhold/backend/internal/adapters/http"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

func TestProductionRoutesExposePublicCatalogAndGuardPrivateEndpoints(t *testing.T) {
	handler := newProductionHandler(nil, nil)
	for _, tc := range []struct {
		method, path string
		want         int
	}{
		{"GET", "/api/v1/catalog/listings/example", http.StatusServiceUnavailable},
		{"GET", "/api/v1/catalog/listings/example/media/example", http.StatusServiceUnavailable},
		{"GET", "/api/v1/admin/properties", http.StatusServiceUnavailable},
		{"GET", "/api/v1/admin/media/example", http.StatusServiceUnavailable},
		{"POST", "/api/v1/admin/water/preview", http.StatusServiceUnavailable},
	} {
		t.Run(tc.path, func(t *testing.T) {
			w := httptest.NewRecorder()
			handler.ServeHTTP(w, httptest.NewRequest(tc.method, tc.path, nil))
			if w.Code != tc.want {
				t.Fatalf("status = %d, want %d", w.Code, tc.want)
			}
		})
	}
}

func TestProductionPrivateRoutesRejectVisitorsAndUnits(t *testing.T) {
	guard, err := identityhttp.NewSessionGuard(identityhttp.GuardConfig{Origin: "https://leases.example.invalid", CSRFKey: bytes.Repeat([]byte{1}, 32), Clock: time.Now, Random: application.CryptoRandom}, routeSessions{})
	if err != nil {
		t.Fatal(err)
	}
	stub := http.NotFoundHandler()
	runtime := &identityRuntime{guard: guard, clock: time.Now, auth: stub, factors: stub, activity: stub, me: stub}
	handler := newProductionHandler(nil, runtime)
	for _, path := range []string{"/api/v1/admin/properties", "/api/v1/admin/units/example/history", "/api/v1/admin/media/example", "/api/v1/admin/water/preview", "/api/v1/admin/units/example/listing/preview"} {
		for _, tc := range []struct {
			session string
			want    int
		}{{"", 401}, {"unit", 403}} {
			t.Run(path+"/"+tc.session, func(t *testing.T) {
				r := httptest.NewRequest("GET", path, nil)
				if tc.session != "" {
					r.AddCookie(&http.Cookie{Name: identityhttp.SessionCookie, Value: tc.session})
				}
				w := httptest.NewRecorder()
				handler.ServeHTTP(w, r)
				if w.Code != tc.want {
					t.Fatalf("status = %d, want %d", w.Code, tc.want)
				}
			})
		}
	}
}

func TestProductionServerMountsDeviceAndDisclosureHandlers(t *testing.T) {
	deviceCalls := 0
	disclosureCalls := 0
	runtime := &identityRuntime{
		auth: http.NotFoundHandler(), factors: http.NotFoundHandler(), activity: http.NotFoundHandler(), me: http.NotFoundHandler(),
		unitDevices: http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
			deviceCalls++
			w.WriteHeader(http.StatusNoContent)
		}),
		unitPassword: http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
			disclosureCalls++
			w.WriteHeader(http.StatusAccepted)
		}),
	}
	handler := newServerHandler(nil, nil, runtime)
	for _, path := range []string{
		"/api/v1/admin/units/101/devices",
		"/api/v1/admin/units/101/devices/sign-out",
		"/api/v1/admin/units/101/devices/device-1/sign-out",
		"/api/v1/admin/units/101/sign-in-events",
	} {
		w := httptest.NewRecorder()
		handler.ServeHTTP(w, httptest.NewRequest(http.MethodGet, path, nil))
		if w.Code != http.StatusNoContent {
			t.Fatalf("device route %s returned %d, want handler response", path, w.Code)
		}
	}
	w := httptest.NewRecorder()
	handler.ServeHTTP(w, httptest.NewRequest(http.MethodPost, "/api/v1/admin/units/101/password/reveal", nil))
	if w.Code != http.StatusAccepted {
		t.Fatalf("disclosure route returned %d, want handler response", w.Code)
	}
	if deviceCalls != 4 || disclosureCalls != 1 {
		t.Fatalf("handler calls = (%d devices, %d disclosure), want (4, 1)", deviceCalls, disclosureCalls)
	}
}
