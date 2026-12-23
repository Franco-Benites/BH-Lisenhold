//go:build integration

package main

import (
	"bytes"
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"image"
	"image/png"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"reflect"
	"strings"
	"testing"
	"time"

	identityhttp "github.com/Franco-Benites/BH-Lisenhold/backend/internal/adapters/http"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/adapters/http/admin"
	identityadapter "github.com/Franco-Benites/BH-Lisenhold/backend/internal/adapters/identity"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/adapters/postgres"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/adapters/security"
	catalog "github.com/Franco-Benites/BH-Lisenhold/backend/internal/catalog/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
	"github.com/jackc/pgx/v5"
)

func TestProductionCatalogWithPostgres(t *testing.T) {
	if testing.Short() {
		t.Skip("PostgreSQL integration test")
	}
	ctx := context.Background()
	target, err := url.Parse(os.Getenv("TEST_DATABASE_URL"))
	if err != nil || target.Hostname() != "127.0.0.1" || target.Port() != "53399" || target.Path != "/bh_identity_test" {
		t.Fatal("unexpected disposable database target")
	}
	var suffix [6]byte
	if _, err := rand.Read(suffix[:]); err != nil {
		t.Fatal(err)
	}
	schema := fmt.Sprintf("identity_host_%x_test", suffix)
	if os.Getenv("TEST_DATABASE_SCHEMA") != "identity_test" {
		t.Fatal("expected disposable identity_test target")
	}
	cwd, err := os.Getwd()
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = os.Chdir(cwd) })
	// The fixture resolves migrations relative to its package directory.
	if err := os.Chdir("../../internal/adapters/postgres"); err != nil {
		t.Fatal(err)
	}
	db, err := postgres.OpenIdentityTestDB(ctx, os.Getenv("TEST_DATABASE_URL"), schema)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		if err := db.Close(); err != nil {
			t.Error(err)
		}
	})
	if err := db.ResetIntegrated(ctx); err != nil {
		t.Fatal(err)
	}
	migration, err := os.ReadFile("../../../migrations/003_06_publication.sql")
	if err != nil {
		t.Fatal(err)
	}
	if _, err = db.Pool.Exec(ctx, string(migration)); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		_, _ = db.Pool.Exec(ctx, `DROP TABLE catalog_listing_media, catalog_media_assets, catalog_listing_revisions, catalog_listings CASCADE; DROP FUNCTION catalog_reject_revision_change()`)
	})
	registry := postgres.NewRegistry(db.Pool)
	property, err := registry.CreateProperty(ctx, postgres.PropertyInput{Name: "Private property", StreetAddress: "Private street", District: "District", Province: "Province", Department: "Department"})
	if err != nil {
		t.Fatal(err)
	}
	unit, err := registry.CreateUnit(ctx, property.ID, postgres.UnitInput{Number: 4, Name: "Approved"})
	if err != nil {
		t.Fatal(err)
	}
	reader := postgres.CatalogReader{Pool: db.Pool, Clock: time.Now}
	var photo bytes.Buffer
	if err := png.Encode(&photo, image.NewRGBA(image.Rect(0, 0, 2, 2))); err != nil {
		t.Fatal(err)
	}
	asset, err := reader.StorePhoto(ctx, unit.ID, "", &photo)
	if err != nil {
		t.Fatal(err)
	}
	selection := catalog.Selection{PropertyFields: []string{"district"}, UnitFields: []string{"name"}, Gallery: []string{asset}}
	preview, err := reader.Preview(ctx, unit.ID, selection)
	if err != nil {
		t.Fatal(err)
	}
	listing, _, err := reader.Publish(ctx, unit.ID, selection, preview.Token)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := db.Pool.Exec(ctx, `UPDATE rental_units SET name='Private draft' WHERE id=$1`, unit.ID); err != nil {
		t.Fatal(err)
	}
	handler := newProductionHandler(db.Pool, nil)
	w := httptest.NewRecorder()
	handler.ServeHTTP(w, httptest.NewRequest(http.MethodGet, "/api/v1/catalog/listings/"+listing.PublicID, nil))
	if w.Code != http.StatusOK || !strings.Contains(w.Body.String(), "Approved") || strings.Contains(w.Body.String(), "Private") {
		t.Fatalf("catalog status %d body %s", w.Code, w.Body.String())
	}
}

func TestProductionIdentityCompositionWithPostgres(t *testing.T) {
	if testing.Short() {
		t.Skip("PostgreSQL integration test")
	}
	ctx := context.Background()
	target, err := url.Parse(os.Getenv("TEST_DATABASE_URL"))
	if err != nil || target.Hostname() != "127.0.0.1" || target.Port() != "53399" || target.Path != "/bh_identity_test" {
		t.Fatal("unexpected disposable database target")
	}
	if os.Getenv("TEST_DATABASE_SCHEMA") != "identity_test" {
		t.Fatal("expected disposable identity_test target")
	}
	var suffix [6]byte
	if _, err := rand.Read(suffix[:]); err != nil {
		t.Fatal(err)
	}
	schema := fmt.Sprintf("identity_routes_%x_test", suffix)
	cwd, err := os.Getwd()
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = os.Chdir(cwd) })
	if err := os.Chdir("../../internal/adapters/postgres"); err != nil {
		t.Fatal(err)
	}
	db, err := postgres.OpenIdentityTestDB(ctx, os.Getenv("TEST_DATABASE_URL"), schema)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		if err := db.Close(); err != nil {
			t.Error(err)
		}
	})
	if err := db.ResetIntegrated(ctx); err != nil {
		t.Fatal(err)
	}
	migration, err := os.ReadFile("../../../migrations/003_06_publication.sql")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := db.Pool.Exec(ctx, string(migration)); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		_, _ = db.Pool.Exec(ctx, `DROP TABLE catalog_listing_media, catalog_media_assets, catalog_listing_revisions, catalog_listings CASCADE; DROP FUNCTION catalog_reject_revision_change()`)
	})

	now := time.Date(2026, time.December, 16, 12, 0, 0, 0, time.FixedZone("Lima", -5*60*60))
	clock := func() time.Time { return now }
	var ownerID, enrollmentID string
	if err := db.Pool.QueryRow(ctx, `SELECT gen_random_uuid()::text`).Scan(&ownerID); err != nil {
		t.Fatal(err)
	}
	if err := db.Pool.QueryRow(ctx, `SELECT gen_random_uuid()::text`).Scan(&enrollmentID); err != nil {
		t.Fatal(err)
	}
	factors, err := postgres.NewFactorRepositoryWithClock(db.Pool, clock)
	if err != nil {
		t.Fatal(err)
	}
	proof := sha256.Sum256([]byte("synthetic-owner-setup-proof:" + ownerID))
	if _, err := factors.BeginInitialEnrollment(ctx, postgres.BeginInitialEnrollmentRequest{
		ID: domain.EnrollmentID(enrollmentID), Subject: domain.AdministratorID(ownerID),
		PendingEncryptedSeed: []byte("synthetic-encrypted-seed"), ProofBinding: proof[:],
		CreatedAt: now, ExpiresAt: now.Add(domain.EnrollmentWindow),
	}); err != nil {
		t.Fatal(err)
	}
	step, err := domain.TOTPStep(now)
	if err != nil {
		t.Fatal(err)
	}
	recovery, err := security.NewDefaultRecoveryCodeGenerator().GenerateSet(ctx, domain.AdministratorID(ownerID), 1)
	if err != nil {
		t.Fatal(err)
	}
	if _, _, err := factors.ActivateInitialOwner(ctx, postgres.ActivateInitialOwnerRequest{
		EnrollmentID: domain.EnrollmentID(enrollmentID), Subject: domain.AdministratorID(ownerID),
		ProofBinding: proof[:], Email: "owner@example.invalid", PasswordVerifier: "synthetic-owner-verifier",
		ActivationStep: step, RecoveryCodes: recovery.Records, Now: now,
	}); err != nil {
		t.Fatal(err)
	}

	sessions, err := postgres.NewSessionRepositoryWithClock(db.Pool, clock)
	if err != nil {
		t.Fatal(err)
	}
	sessionService, err := application.NewSessionService(postgres.NewSessionStore(sessions))
	if err != nil {
		t.Fatal(err)
	}
	token, digest, err := application.NewOpaqueToken(application.CryptoRandom, "session")
	if err != nil {
		t.Fatal(err)
	}
	csrf, binding, err := application.SessionCSRF(token)
	if err != nil {
		t.Fatal(err)
	}
	var sessionID string
	if err := db.Pool.QueryRow(ctx, `SELECT gen_random_uuid()::text`).Scan(&sessionID); err != nil {
		t.Fatal(err)
	}
	if _, err := sessions.CreateAdministratorSession(ctx, postgres.CreateAdminSessionRequest{
		SessionID: domain.SessionID(sessionID), TokenDigest: digest, CSRFBinding: binding,
		AdminID: domain.AdministratorID(ownerID), ExpectedGeneration: 1, IssuedAt: now,
	}); err != nil {
		t.Fatal(err)
	}
	const origin = "https://identity.example.invalid"
	guard, err := identityhttp.NewSessionGuard(identityhttp.GuardConfig{
		Origin: origin, CSRFKey: bytes.Repeat([]byte{0x42}, 32), Clock: clock, Random: application.CryptoRandom,
	}, sessionService)
	if err != nil {
		t.Fatal(err)
	}
	passwords := security.NewCredentialsWithPool(security.NewPasswordWorkPool(2, 8, 5*time.Second))
	key := bytes.Repeat([]byte{0x73}, 32)
	cipher := security.NewUnitPasswordCipher("synthetic", map[string][]byte{"synthetic": key}, "unit-password")
	credentials := application.CredentialService{
		Store: postgres.CredentialStore{Pool: db.Pool, Clock: clock}, Passwords: passwords,
		Cipher: cipher, Clock: clock, Random: application.CryptoRandom,
	}
	deviceStore, err := postgres.NewDeviceAccessRepository(db.Pool)
	if err != nil {
		t.Fatal(err)
	}
	runtime := &identityRuntime{
		guard: guard, principals: identityadapter.NewPrincipalResolver(sessionService), clock: clock,
		auth: http.NotFoundHandler(), factors: http.NotFoundHandler(), activity: http.NotFoundHandler(), me: http.NotFoundHandler(),
		unitDevices: admin.NewUnitDevicesHandler(guard, application.NewDeviceAccessService(deviceStore)),
		unitPassword: admin.UnitPasswordHandler{Guard: guard, Service: application.DisclosureService{
			Store: postgres.DisclosureStore{Pool: db.Pool, Clock: clock}, Cipher: cipher,
		}},
		unitCredentials: &admin.UnitCredentialsHandler{
			Guard: guard, Service: credentials, Clock: clock,
			Snapshots: postgres.IdentityTransactions{Pool: db.Pool, Bind: func(tx pgx.Tx) application.UnitStore {
				return postgres.NewBoundUnitStore(tx)
			}},
		},
	}
	handler := newProductionHandler(db.Pool, runtime)
	call := func(method, path, body string) *httptest.ResponseRecorder {
		t.Helper()
		req := httptest.NewRequest(method, origin+path, strings.NewReader(body))
		req.AddCookie(&http.Cookie{Name: identityhttp.SessionCookie, Value: token, Path: "/", Secure: true})
		if body != "" {
			req.Header.Set("Content-Type", "application/json")
		}
		if method != http.MethodGet && method != http.MethodHead {
			req.Header.Set("Origin", origin)
			req.Header.Set("X-CSRF-Token", csrf)
		}
		w := httptest.NewRecorder()
		handler.ServeHTTP(w, req)
		return w
	}
	decode := func(w *httptest.ResponseRecorder, out any) {
		t.Helper()
		if err := json.Unmarshal(w.Body.Bytes(), out); err != nil {
			t.Fatalf("decode status %d response: %v", w.Code, err)
		}
	}
	checkStatus := func(w *httptest.ResponseRecorder, want int) {
		t.Helper()
		if w.Code != want {
			t.Fatalf("status %d, want %d: %s", w.Code, want, w.Body.String())
		}
	}

	unauthorized := httptest.NewRecorder()
	handler.ServeHTTP(unauthorized, httptest.NewRequest(http.MethodGet, origin+"/api/v1/admin/properties", nil))
	checkStatus(unauthorized, http.StatusUnauthorized)

	propertyResponse := call(http.MethodPost, "/api/v1/admin/properties", `{"name":"Synthetic property","pin":{"latitude":-12.0464,"longitude":-77.0428},"street_address":"Fictional street","district":"District","province":"Province","department":"Department"}`)
	checkStatus(propertyResponse, http.StatusCreated)
	var property struct {
		ID   string `json:"property_id"`
		Code string `json:"property_code"`
	}
	decode(propertyResponse, &property)
	if property.ID == "" || property.Code != "PROP001" {
		t.Fatalf("unexpected property identity: %#v", property)
	}

	register := func(number int) string {
		t.Helper()
		w := call(http.MethodPost, "/api/v1/admin/properties/"+property.ID+"/units", fmt.Sprintf(`{"unit_number":%d,"name":"Unit %d"}`, number, number))
		checkStatus(w, http.StatusCreated)
		var unit struct {
			ID       string `json:"unit_id"`
			Username string `json:"username"`
		}
		decode(w, &unit)
		if unit.ID == "" || unit.Username != fmt.Sprintf("PROP001-DEP%02d", number) {
			t.Fatalf("unexpected registered unit: %#v", unit)
		}
		return unit.ID
	}
	unit4 := register(4)
	unit101 := register(101)
	unit102 := register(102)

	rename := call(http.MethodPatch, "/api/v1/admin/units/"+unit4, `{"name":"Renamed unit"}`)
	checkStatus(rename, http.StatusOK)
	var renamed struct {
		Username string `json:"username"`
		Name     string `json:"name"`
	}
	decode(rename, &renamed)
	if renamed.Username != "PROP001-DEP04" || renamed.Name != "Renamed unit" {
		t.Fatalf("rename changed stable identity: %#v", renamed)
	}

	deferred := call(http.MethodPost, "/api/v1/admin/units/"+unit101+"/password", `{"expected_version":0,"new_password":"synthetic-first-password-101"}`)
	checkStatus(deferred, http.StatusOK)
	var vacant struct {
		HasPassword       bool    `json:"has_password"`
		CredentialVersion int     `json:"credential_version"`
		OccupancyStatus   string  `json:"occupancy_status"`
		ActiveStayID      *string `json:"active_stay_id"`
	}
	decode(deferred, &vacant)
	if !vacant.HasPassword || vacant.CredentialVersion != 1 || vacant.OccupancyStatus != "vacant" || vacant.ActiveStayID != nil {
		t.Fatalf("deferred assignment changed occupancy: %#v", vacant)
	}

	assign := call(http.MethodPost, "/api/v1/admin/units/"+unit101+"/password", `{"expected_version":1,"new_password":"synthetic-current-password-101","occupant_name":"Alex","move_in_date":"2026-12-01"}`)
	checkStatus(assign, http.StatusOK)
	var occupied struct {
		CredentialVersion int     `json:"credential_version"`
		OccupancyStatus   string  `json:"occupancy_status"`
		ActiveStayID      *string `json:"active_stay_id"`
	}
	decode(assign, &occupied)
	if occupied.CredentialVersion != 2 || occupied.OccupancyStatus != "occupied" || occupied.ActiveStayID == nil {
		t.Fatalf("named assignment did not start a stay: %#v", occupied)
	}
	stayID := *occupied.ActiveStayID

	for _, path := range []string{
		"/api/v1/admin/units/" + unit101 + "/devices",
		"/api/v1/admin/units/" + unit101 + "/sign-in-events?stay_id=" + stayID,
	} {
		w := call(http.MethodGet, path, "")
		checkStatus(w, http.StatusOK)
		if w.Header().Get("Cache-Control") != "no-store" {
			t.Fatalf("private access response lacks no-store for %s", path)
		}
	}
	allDevices := call(http.MethodPost, "/api/v1/admin/units/"+unit101+"/devices/sign-out", `{"expected_stay_id":"`+stayID+`","scope":"all"}`)
	checkStatus(allDevices, http.StatusNoContent)
	revealed := call(http.MethodPost, "/api/v1/admin/units/"+unit101+"/password/reveal", `{"expected_version":2}`)
	checkStatus(revealed, http.StatusOK)
	if revealed.Header().Get("Cache-Control") != "no-store" {
		t.Fatal("revealed password response lacks no-store")
	}
	var secret struct {
		UnitID   string `json:"unit_id"`
		Password string `json:"password"`
	}
	decode(revealed, &secret)
	if secret.UnitID != unit101 || secret.Password != "synthetic-current-password-101" {
		t.Fatalf("unexpected explicitly revealed current credential: %#v", secret)
	}
	for _, path := range []string{
		"/api/v1/admin/units/" + unit101 + "/devices",
		"/api/v1/admin/units/" + unit101 + "/sign-in-events?stay_id=" + stayID,
	} {
		unauthorized := httptest.NewRecorder()
		handler.ServeHTTP(unauthorized, httptest.NewRequest(http.MethodGet, origin+path, nil))
		checkStatus(unauthorized, http.StatusUnauthorized)
	}
	unauthorizedReveal := httptest.NewRecorder()
	handler.ServeHTTP(unauthorizedReveal, httptest.NewRequest(http.MethodPost, origin+"/api/v1/admin/units/"+unit101+"/password/reveal", strings.NewReader(`{"expected_version":2}`)))
	checkStatus(unauthorizedReveal, http.StatusUnauthorized)

	peer := call(http.MethodPost, "/api/v1/admin/units/"+unit102+"/password", `{"expected_version":0,"new_password":"synthetic-current-password-102","occupant_name":"Jordan","move_in_date":"2026-12-12"}`)
	checkStatus(peer, http.StatusOK)

	closeBody := fmt.Sprintf(`{"expected_version":2,"new_password":"synthetic-closed-password-101","confirm_end":true,"move_out_date":"2026-12-16"}`)
	closePath := "/api/v1/admin/units/" + unit101 + "/stays/" + stayID + "/close"
	closed := call(http.MethodPost, closePath, closeBody)
	checkStatus(closed, http.StatusOK)
	var vacantAgain struct {
		CredentialVersion int     `json:"credential_version"`
		OccupancyStatus   string  `json:"occupancy_status"`
		ActiveStayID      *string `json:"active_stay_id"`
	}
	decode(closed, &vacantAgain)
	if vacantAgain.CredentialVersion != 3 || vacantAgain.OccupancyStatus != "vacant" || vacantAgain.ActiveStayID != nil {
		t.Fatalf("closure did not leave unit vacant: %#v", vacantAgain)
	}

	// Model a client that lost the committed response by replaying the same command.
	replayed := call(http.MethodPost, closePath, closeBody)
	if replayed.Code != http.StatusConflict {
		t.Fatalf("replayed closure status %d, want %d: %s", replayed.Code, http.StatusConflict, replayed.Body.String())
	}
	current := call(http.MethodGet, "/api/v1/admin/units/"+unit101+"/access", "")
	checkStatus(current, http.StatusOK)
	decode(current, &vacantAgain)
	if vacantAgain.CredentialVersion != 3 || vacantAgain.OccupancyStatus != "vacant" {
		t.Fatalf("replay changed committed access state: %#v", vacantAgain)
	}
	history := call(http.MethodGet, "/api/v1/admin/units/"+unit101+"/history", "")
	checkStatus(history, http.StatusOK)
	var periods struct {
		Periods []struct {
			StayID      string  `json:"stay_id"`
			Occupant    string  `json:"occupant_name"`
			MoveOutDate *string `json:"move_out_date"`
		} `json:"periods"`
	}
	decode(history, &periods)
	if len(periods.Periods) != 1 || periods.Periods[0].StayID != stayID || periods.Periods[0].Occupant != "Alex" || periods.Periods[0].MoveOutDate == nil || *periods.Periods[0].MoveOutDate != "2026-12-16" {
		t.Fatalf("unexpected committed history after closure: %#v", periods)
	}
	peerAccess := call(http.MethodGet, "/api/v1/admin/units/"+unit102+"/access", "")
	checkStatus(peerAccess, http.StatusOK)
	var peerView struct {
		Username          string `json:"username"`
		CredentialVersion int    `json:"credential_version"`
		OccupancyStatus   string `json:"occupancy_status"`
	}
	decode(peerAccess, &peerView)
	if peerView.Username != "PROP001-DEP102" || peerView.CredentialVersion != 1 || peerView.OccupancyStatus != "occupied" {
		t.Fatalf("closure changed peer unit state: %#v", peerView)
	}

	waterRequest := `{"property_id":"` + property.ID + `","period":"2026-12","total_minor":12000,"unit_ids":["` + unit102 + `"]}`
	waterPreview := call(http.MethodPost, "/api/v1/admin/water/preview", waterRequest)
	checkStatus(waterPreview, http.StatusOK)
	unauthorizedWater := httptest.NewRecorder()
	handler.ServeHTTP(unauthorizedWater, httptest.NewRequest(http.MethodPost, origin+"/api/v1/admin/water/preview", strings.NewReader(waterRequest)))
	checkStatus(unauthorizedWater, http.StatusUnauthorized)

	var photo bytes.Buffer
	if err := png.Encode(&photo, image.NewRGBA(image.Rect(0, 0, 2, 2))); err != nil {
		t.Fatal(err)
	}
	var upload bytes.Buffer
	multipartWriter := multipart.NewWriter(&upload)
	if err := multipartWriter.WriteField("kind", "photo"); err != nil {
		t.Fatal(err)
	}
	part, err := multipartWriter.CreateFormFile("file", "synthetic.png")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := part.Write(photo.Bytes()); err != nil {
		t.Fatal(err)
	}
	if err := multipartWriter.Close(); err != nil {
		t.Fatal(err)
	}
	uploadRequest := httptest.NewRequest(http.MethodPost, origin+"/api/v1/admin/units/"+unit4+"/media", &upload)
	uploadRequest.AddCookie(&http.Cookie{Name: identityhttp.SessionCookie, Value: token, Path: "/", Secure: true})
	uploadRequest.Header.Set("Content-Type", multipartWriter.FormDataContentType())
	uploadRequest.Header.Set("Origin", origin)
	uploadRequest.Header.Set("X-CSRF-Token", csrf)
	uploadResponse := httptest.NewRecorder()
	handler.ServeHTTP(uploadResponse, uploadRequest)
	checkStatus(uploadResponse, http.StatusCreated)
	var asset struct {
		ID string `json:"asset_id"`
	}
	decode(uploadResponse, &asset)
	if asset.ID == "" {
		t.Fatal("media upload returned no asset id")
	}
	media := call(http.MethodGet, "/api/v1/admin/media/"+asset.ID, "")
	checkStatus(media, http.StatusOK)
	if media.Header().Get("Content-Type") != "image/png" || !bytes.Equal(media.Body.Bytes(), photo.Bytes()) {
		t.Fatalf("private media response did not preserve the ready photo: %q", media.Header().Get("Content-Type"))
	}
	unauthorizedMedia := httptest.NewRecorder()
	handler.ServeHTTP(unauthorizedMedia, httptest.NewRequest(http.MethodGet, origin+"/api/v1/admin/media/"+asset.ID, nil))
	checkStatus(unauthorizedMedia, http.StatusUnauthorized)

	selection := `{"property_fields":["district"],"unit_fields":["name"],"gallery":["` + asset.ID + `"]}`
	previewResponse := call(http.MethodPost, "/api/v1/admin/units/"+unit4+"/listing/preview", selection)
	checkStatus(previewResponse, http.StatusOK)
	var preview struct {
		Token   string          `json:"preview_token"`
		Listing catalog.Listing `json:"listing"`
	}
	decode(previewResponse, &preview)
	if preview.Token == "" || preview.Listing.RentalStatus != "vacant" || preview.Listing.Unit.Name != "Renamed unit" {
		t.Fatalf("unexpected private preview: %#v", preview)
	}
	publishBody := strings.TrimSuffix(selection, "}") + `,"preview_token":"` + preview.Token + `"}`
	publishedResponse := call(http.MethodPut, "/api/v1/admin/units/"+unit4+"/listing", publishBody)
	checkStatus(publishedResponse, http.StatusCreated)
	var published catalog.Listing
	decode(publishedResponse, &published)
	if published.PublicID == "" || published.Revision != 1 {
		t.Fatalf("unexpected first publication: %#v", published)
	}
	publicRead := func() (catalog.Listing, string) {
		t.Helper()
		w := call(http.MethodGet, "/api/v1/catalog/listings/"+published.PublicID, "")
		checkStatus(w, http.StatusOK)
		var listing catalog.Listing
		decode(w, &listing)
		return listing, w.Body.String()
	}
	beforeStatus, _ := publicRead()
	if beforeStatus.PublicID != published.PublicID || beforeStatus.Revision != 1 || beforeStatus.RentalStatus != "vacant" {
		t.Fatalf("unexpected public listing before occupancy change: %#v", beforeStatus)
	}
	privateDraft := call(http.MethodPatch, "/api/v1/admin/units/"+unit4, `{"name":"Private draft unit"}`)
	checkStatus(privateDraft, http.StatusOK)
	unit4Assignment := call(http.MethodPost, "/api/v1/admin/units/"+unit4+"/password", `{"expected_version":0,"new_password":"synthetic-current-password-4","occupant_name":"Sam","move_in_date":"2026-12-16"}`)
	checkStatus(unit4Assignment, http.StatusOK)
	afterStatus, publicBody := publicRead()
	if afterStatus.PublicID != beforeStatus.PublicID || afterStatus.Revision != beforeStatus.Revision || afterStatus.RentalStatus != "rented" {
		t.Fatalf("live status did not update independently of publication: before=%#v after=%#v", beforeStatus, afterStatus)
	}
	afterStatus.RentalStatus = beforeStatus.RentalStatus
	if !reflect.DeepEqual(beforeStatus, afterStatus) {
		t.Fatalf("occupancy changed fields besides live status: before=%#v after=%#v", beforeStatus, afterStatus)
	}
	for _, secret := range []string{"Private draft unit", "Sam", "Fictional street", "2026-12-16"} {
		if strings.Contains(publicBody, secret) {
			t.Fatalf("public listing leaked %q: %s", secret, publicBody)
		}
	}

	var unprovisionedID string
	if err := db.Pool.QueryRow(ctx, `SELECT gen_random_uuid()::text`).Scan(&unprovisionedID); err != nil {
		t.Fatal(err)
	}
	if _, err := db.Pool.Exec(ctx, `INSERT INTO rental_units(id,property_id,unit_number,name) VALUES($1,$2,99,'Unprovisioned')`, unprovisionedID, property.ID); err != nil {
		t.Fatal(err)
	}
	unknownPreview := call(http.MethodPost, "/api/v1/admin/units/"+unprovisionedID+"/listing/preview", selection)
	if unknownPreview.Code != http.StatusServiceUnavailable || strings.Contains(unknownPreview.Body.String(), "preview_token") {
		t.Fatalf("unknown occupancy preview status %d body %s", unknownPreview.Code, unknownPreview.Body.String())
	}
}
