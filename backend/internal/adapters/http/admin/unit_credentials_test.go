package admin

import (
	"context"
	"encoding/json"
	"errors"
	identityhttp "github.com/Franco-Benites/BH-Lisenhold/backend/internal/adapters/http"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

type testSessions struct{}

func (testSessions) Current(_ context.Context, token string) (application.CurrentSession, error) {
	if token == "owner" {
		return application.CurrentSession{Role: domain.RoleAdministrator, Administrator: domain.AdministratorPrincipal{AdministratorID: "owner", SessionID: "session"}, CSRF: "csrf"}, nil
	}
	if token == "unit" {
		return application.CurrentSession{Role: domain.RoleUnit}, nil
	}
	return application.CurrentSession{}, application.ErrSessionRequired
}
func (testSessions) RecordAdministratorAction(context.Context, string) (application.CurrentSession, error) {
	return application.CurrentSession{}, nil
}
func (testSessions) SignOut(context.Context, string) error { return nil }

type testSnapshots struct{}

func (testSnapshots) WithinSnapshot(ctx context.Context, f func(application.UnitReader) error) error {
	return f(testReader{})
}

type testReader struct{}

func (testReader) LoadUnit(_ context.Context, id domain.UnitID) (application.UnitSnapshot, error) {
	return application.UnitSnapshot{Account: domain.UnitAccount{ID: "a", UnitID: id, Username: "PROP001-DEP04"}}, nil
}
func TestUnitCredentialHTTPAuthorizationAndFields(t *testing.T) {
	guard, err := identityhttp.NewSessionGuard(identityhttp.GuardConfig{Origin: "https://leases.example.invalid", CSRFKey: make([]byte, 32), Clock: time.Now, Random: application.CryptoRandom}, testSessions{})
	if err != nil {
		t.Fatal(err)
	}
	h := UnitCredentialsHandler{Guard: guard, Snapshots: testSnapshots{}, Clock: time.Now}
	for _, tc := range []struct {
		name, method, path, cookie, body string
		status                           int
		code                             string
	}{
		{"visitor", "GET", "access", "", "", 401, "session_required"}, {"unit", "GET", "access", "unit", "", 403, "forbidden"}, {"owner", "GET", "access", "owner", "", 200, "PROP001-DEP04"},
		{"mixed", "POST", "stays/01234567-89ab-4cde-8fab-0123456789ab/close", "owner", `{"expected_version":1,"new_password":"secret","confirm_end":true,"occupant_name":""}`, 422, "combined_handover"},
		{"unconfirmed", "POST", "stays/01234567-89ab-4cde-8fab-0123456789ab/close", "owner", `{"expected_version":1,"new_password":"secret"}`, 422, "confirmation_required"},
		{"unknown", "POST", "password", "owner", `{"expected_version":0,"new_password":"secret","injected":true}`, 400, "invalid_request"},
		{"missing version", "POST", "password", "owner", `{"new_password":"secret"}`, 400, "invalid_request"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			r := httptest.NewRequest(tc.method, "https://leases.example.invalid/api/v1/admin/units/01234567-89ab-4cde-8fab-0123456789ab/"+tc.path, strings.NewReader(tc.body))
			if tc.cookie != "" {
				r.AddCookie(&http.Cookie{Name: identityhttp.SessionCookie, Value: tc.cookie})
			}
			if tc.method == "POST" {
				r.Header.Set("Content-Type", "application/json")
				r.Header.Set("Origin", "https://leases.example.invalid")
				r.Header.Set("X-CSRF-Token", "csrf")
			}
			w := httptest.NewRecorder()
			h.ServeHTTP(w, r)
			if w.Code != tc.status || !strings.Contains(w.Body.String(), tc.code) || strings.Contains(w.Body.String(), "secret") {
				t.Fatalf("status=%d body=%s", w.Code, w.Body.String())
			}
		})
	}
}

func TestUnitCredentialHTTPFailureMapping(t *testing.T) {
	for _, tc := range []struct {
		name string
		err  error
		want int
		code string
	}{
		{"missing unit", application.ErrUnitNotFound, http.StatusNotFound, "unit_not_found"},
		{"stale credential", application.ErrStaleCredential, http.StatusConflict, "stale_credential"},
		{"stale stay", application.ErrStaleStay, http.StatusConflict, "stale_stay"},
		{"closure required", application.ErrClosureRequired, http.StatusConflict, "closure_required"},
		{"password required", application.ErrPasswordRequired, http.StatusUnprocessableEntity, "password_required"},
		{"unchanged password", application.ErrPasswordUnchanged, http.StatusUnprocessableEntity, "password_unchanged"},
		{"reused password", application.ErrPasswordReused, http.StatusUnprocessableEntity, "password_reused"},
		{"invalid date", domain.ErrInvalidStayDate, http.StatusUnprocessableEntity, "invalid_stay_date"},
		{"missing closure confirmation", domain.ErrClosureConfirmation, http.StatusUnprocessableEntity, "confirmation_required"},
		{"identity unavailable", application.ErrIdentityUnavailable, http.StatusServiceUnavailable, "identity_unavailable"},
		{"missing session", application.ErrSessionRequired, http.StatusUnauthorized, "session_required"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			w := httptest.NewRecorder()
			unitFailure(w, tc.err)
			if w.Code != tc.want || !strings.Contains(w.Body.String(), tc.code) || strings.Contains(w.Body.String(), "secret") {
				t.Fatalf("status=%d body=%s, want %d/%s", w.Code, w.Body.String(), tc.want, tc.code)
			}
		})
	}
}

type credentialHTTPStore struct {
	state     application.CredentialSnapshot
	commits   int
	loadErr   error
	commitErr error
}

func (s *credentialHTTPStore) LoadCredentials(context.Context, domain.UnitID) (application.CredentialSnapshot, error) {
	return s.state, s.loadErr
}
func (s *credentialHTTPStore) CommitCredentials(_ context.Context, change application.CredentialChange) error {
	if s.commitErr != nil {
		return s.commitErr
	}
	s.commits++
	if len(s.state.Current) != 0 {
		s.state.Retired = append(s.state.Retired, append(application.PasswordVerifier(nil), s.state.Current...))
	}
	s.state.Account.CredentialVersion = change.Command.ExpectedVersion + 1
	s.state.Current = append(application.PasswordVerifier(nil), change.NewVerifier...)
	if change.Command.StayID != "" {
		for i := range s.state.Stays {
			if s.state.Stays[i].ID == change.Command.StayID {
				closed := change.At
				s.state.Stays[i].MoveOutDate = change.Date
				s.state.Stays[i].ClosedAt = &closed
			}
		}
	}
	if change.NewStayID != "" {
		s.state.Stays = append(s.state.Stays, domain.Stay{ID: change.NewStayID, AccountID: s.state.Account.ID, StartVersion: change.Command.ExpectedVersion + 1, OccupantName: change.OccupantName, MoveInDate: change.Date, StartedAt: change.At})
	}
	return nil
}
func (s *credentialHTTPStore) LoadUnit(_ context.Context, id domain.UnitID) (application.UnitSnapshot, error) {
	if s.loadErr != nil {
		return application.UnitSnapshot{}, s.loadErr
	}
	if id != s.state.Account.UnitID {
		return application.UnitSnapshot{}, application.ErrUnitNotFound
	}
	return application.UnitSnapshot{Account: s.state.Account, Stays: s.state.Stays}, nil
}

type credentialHTTPSnapshots struct{ store *credentialHTTPStore }

func (s credentialHTTPSnapshots) WithinSnapshot(ctx context.Context, read func(application.UnitReader) error) error {
	return read(s.store)
}

type credentialHTTPPasswords struct{ verifyErr, hashErr error }

func (p credentialHTTPPasswords) Hash(_ context.Context, password []byte) (application.PasswordVerifier, error) {
	if p.hashErr != nil {
		return nil, p.hashErr
	}
	return append(application.PasswordVerifier(nil), password...), nil
}
func (p credentialHTTPPasswords) Verify(_ context.Context, password []byte, verifier application.PasswordVerifier) (bool, error) {
	if p.verifyErr != nil {
		return false, p.verifyErr
	}
	return string(password) == string(verifier), nil
}

type credentialHTTPCipher struct{}

func (credentialHTTPCipher) Encrypt(_ context.Context, _ domain.AccountID, _ int, password []byte) (application.EncryptedUnitPassword, error) {
	return append(application.EncryptedUnitPassword("sealed:"), password...), nil
}
func (credentialHTTPCipher) Decrypt(context.Context, domain.AccountID, int, application.EncryptedUnitPassword) ([]byte, error) {
	return nil, errors.New("not used")
}

func credentialHTTPHandler(t *testing.T, store *credentialHTTPStore, passwords credentialHTTPPasswords) UnitCredentialsHandler {
	t.Helper()
	guard, err := identityhttp.NewSessionGuard(identityhttp.GuardConfig{Origin: "https://leases.example.invalid", CSRFKey: make([]byte, 32), Clock: time.Now, Random: application.CryptoRandom}, testSessions{})
	if err != nil {
		t.Fatal(err)
	}
	clock := func() time.Time { return time.Date(2026, 12, 16, 12, 0, 0, 0, time.UTC) }
	return UnitCredentialsHandler{
		Guard: guard, Snapshots: credentialHTTPSnapshots{store: store}, Clock: clock,
		Service: application.CredentialService{Store: store, Passwords: passwords, Cipher: credentialHTTPCipher{}, Clock: clock, Random: application.CryptoRandom},
	}
}

func serveCredentialHTTP(h UnitCredentialsHandler, method, tail, body string) *httptest.ResponseRecorder {
	r := httptest.NewRequest(method, "https://leases.example.invalid/api/v1/admin/units/01234567-89ab-4cde-8fab-0123456789ab/"+tail, strings.NewReader(body))
	r.AddCookie(&http.Cookie{Name: identityhttp.SessionCookie, Value: "owner"})
	if method == http.MethodPost {
		r.Header.Set("Content-Type", "application/json")
		r.Header.Set("Origin", "https://leases.example.invalid")
		r.Header.Set("X-CSRF-Token", "csrf")
	}
	w := httptest.NewRecorder()
	h.ServeHTTP(w, r)
	return w
}

func TestUnitCredentialHTTPRejectedCommandsNeverCommit(t *testing.T) {
	active := domain.Stay{ID: "11234567-89ab-4cde-8fab-0123456789ab", AccountID: "a", StartVersion: 2, OccupantName: "Alex", MoveInDate: "2026-12-01", StartedAt: time.Date(2026, 12, 1, 15, 0, 0, 0, time.UTC)}
	for _, tc := range []struct {
		name, path, body string
		stays            []domain.Stay
		passwords        credentialHTTPPasswords
		status           int
		code             string
	}{
		{name: "stale version", path: "password", body: `{"expected_version":0,"new_password":"synthetic-new"}`, status: 409, code: "stale_credential"},
		{name: "current password", path: "password", body: `{"expected_version":2,"new_password":"synthetic-current"}`, status: 422, code: "password_unchanged"},
		{name: "retired password", path: "password", body: `{"expected_version":2,"new_password":"synthetic-previous"}`, status: 422, code: "password_reused"},
		{name: "orphan move-in date", path: "password", body: `{"expected_version":2,"new_password":"synthetic-new","move_in_date":"2026-12-10"}`, status: 422, code: "invalid_stay_date"},
		{name: "stale stay", path: "stays/21234567-89ab-4cde-8fab-0123456789ab/close", body: `{"expected_version":2,"new_password":"synthetic-new","confirm_end":true}`, stays: []domain.Stay{active}, status: 409, code: "stale_stay"},
		{name: "password work unavailable", path: "password", body: `{"expected_version":2,"new_password":"synthetic-new"}`, passwords: credentialHTTPPasswords{verifyErr: errors.New("synthetic capacity failure")}, status: 503, code: "identity_unavailable"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			store := &credentialHTTPStore{state: application.CredentialSnapshot{
				Account: domain.UnitAccount{ID: "a", UnitID: "01234567-89ab-4cde-8fab-0123456789ab", Username: "PROP001-DEP101", CredentialVersion: 2},
				Stays:   tc.stays, Current: []byte("synthetic-current"), Retired: []application.PasswordVerifier{[]byte("synthetic-previous")},
			}}
			h := credentialHTTPHandler(t, store, tc.passwords)
			w := serveCredentialHTTP(h, http.MethodPost, tc.path, tc.body)
			if w.Code != tc.status || !strings.Contains(w.Body.String(), tc.code) || store.commits != 0 {
				t.Fatalf("status=%d body=%s commits=%d, want %d/%s and no commit", w.Code, w.Body.String(), store.commits, tc.status, tc.code)
			}
			if strings.Contains(w.Body.String(), "synthetic-current") || strings.Contains(w.Body.String(), "synthetic-previous") || strings.Contains(w.Body.String(), "synthetic-new") {
				t.Fatalf("rejected command disclosed a credential: %s", w.Body.String())
			}
		})
	}
}

func TestUnitCredentialHTTPSuccessfulAssignmentAndClosureExposeOnlyAccess(t *testing.T) {
	active := domain.Stay{ID: "11234567-89ab-4cde-8fab-0123456789ab", AccountID: "a", StartVersion: 1, OccupantName: "Alex", MoveInDate: "2026-12-01", StartedAt: time.Date(2026, 12, 1, 15, 0, 0, 0, time.UTC)}
	for _, tc := range []struct {
		name, path, body, occupancy string
		state                       application.CredentialSnapshot
		version                     int
	}{
		{name: "first assignment", path: "password", body: `{"expected_version":0,"new_password":"synthetic-first-password","occupant_name":"Alex","move_in_date":"2026-12-01"}`, state: application.CredentialSnapshot{Account: domain.UnitAccount{ID: "a", UnitID: "01234567-89ab-4cde-8fab-0123456789ab", Username: "PROP001-DEP101"}}, occupancy: "occupied", version: 1},
		{name: "explicit closure", path: "stays/11234567-89ab-4cde-8fab-0123456789ab/close", body: `{"expected_version":1,"new_password":"synthetic-replacement-password","confirm_end":true,"move_out_date":"2026-12-16"}`, state: application.CredentialSnapshot{Account: domain.UnitAccount{ID: "a", UnitID: "01234567-89ab-4cde-8fab-0123456789ab", Username: "PROP001-DEP101", CredentialVersion: 1}, Stays: []domain.Stay{active}, Current: []byte("synthetic-outgoing-password")}, occupancy: "vacant", version: 2},
	} {
		t.Run(tc.name, func(t *testing.T) {
			store := &credentialHTTPStore{state: tc.state}
			h := credentialHTTPHandler(t, store, credentialHTTPPasswords{})
			w := serveCredentialHTTP(h, http.MethodPost, tc.path, tc.body)
			var view accessView
			if err := json.Unmarshal(w.Body.Bytes(), &view); err != nil {
				t.Fatal(err)
			}
			if w.Code != 200 || view.CredentialVersion != tc.version || view.OccupancyStatus != tc.occupancy || store.commits != 1 {
				t.Fatalf("status=%d view=%+v commits=%d", w.Code, view, store.commits)
			}
			if w.Header().Get("Cache-Control") != "no-store" || strings.Contains(w.Body.String(), "synthetic-") {
				t.Fatalf("response cached or disclosed a credential: headers=%v body=%s", w.Header(), w.Body.String())
			}
		})
	}
}
