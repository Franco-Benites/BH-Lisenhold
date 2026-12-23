package admin

import (
	"bytes"
	"encoding/json"
	"errors"
	"io"
	"mime"
	"net/http"
	"reflect"
	"strings"
	"unicode/utf8"

	identityhttp "github.com/Franco-Benites/BH-Lisenhold/backend/internal/adapters/http"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/adapters/identity"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/adapters/postgres"
	identityapp "github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
	"github.com/jackc/pgx/v5"
)

type RegistryHandler struct {
	Registry *postgres.Registry
	Guard    *identityhttp.SessionGuard
	Sessions identity.PrincipalSessions
}

func NewRegistryHandler(registry *postgres.Registry, guard *identityhttp.SessionGuard, sessions identity.PrincipalSessions) *RegistryHandler {
	return &RegistryHandler{registry, guard, sessions}
}
func registryError(w http.ResponseWriter, err error) {
	status, code := http.StatusServiceUnavailable, "identity_unavailable"
	switch {
	case errors.Is(err, postgres.ErrRegistryInvalid):
		status, code = 422, "invalid_selection"
	case errors.Is(err, postgres.ErrRegistryNotFound):
		status, code = 404, "not_found"
	case errors.Is(err, postgres.ErrUnitNumberTaken):
		status, code = 409, "unit_number_taken"
	}
	identityhttp.WriteIdentityJSON(w, status, map[string]any{"code": code})
}
func validateRegistryObject(d *json.Decoder, typ reflect.Type) error {
	for typ.Kind() == reflect.Pointer {
		typ = typ.Elem()
	}
	if typ.Kind() != reflect.Struct {
		return errors.New("invalid object")
	}
	token, err := d.Token()
	if err != nil || token != json.Delim('{') {
		return errors.New("invalid object")
	}
	fields := map[string]reflect.Type{}
	for i := 0; i < typ.NumField(); i++ {
		f := typ.Field(i)
		name, _, _ := strings.Cut(f.Tag.Get("json"), ",")
		if name != "" && name != "-" {
			fields[name] = f.Type
		}
	}
	seen := map[string]bool{}
	for d.More() {
		token, err = d.Token()
		name, ok := token.(string)
		if err != nil || !ok || seen[name] {
			return errors.New("duplicate or invalid key")
		}
		field, ok := fields[name]
		if !ok {
			return errors.New("unknown field")
		}
		seen[name] = true
		var raw json.RawMessage
		if err = d.Decode(&raw); err != nil || len(raw) == 0 {
			return errors.New("invalid value")
		}
		base := field
		for base.Kind() == reflect.Pointer {
			base = base.Elem()
		}
		if base.Kind() == reflect.Struct {
			nested := json.NewDecoder(bytes.NewReader(raw))
			if err = validateRegistryObject(nested, base); err != nil {
				return err
			}
		}
	}
	token, err = d.Token()
	if err != nil || token != json.Delim('}') {
		return errors.New("invalid object")
	}
	return nil
}
func decodeRegistry(r *http.Request, dst any) error {
	media, _, err := mime.ParseMediaType(r.Header.Get("Content-Type"))
	if err != nil || media != "application/json" || len(r.Header.Values("Content-Type")) != 1 || len(r.Header.Values("Content-Encoding")) != 0 {
		return errors.New("invalid content type")
	}
	raw, err := io.ReadAll(io.LimitReader(r.Body, 65537))
	if err != nil || len(raw) > 65536 || !utf8.Valid(raw) {
		return errors.New("invalid body")
	}
	d := json.NewDecoder(bytes.NewReader(raw))
	typ := reflect.TypeOf(dst)
	if typ.Kind() != reflect.Pointer {
		return errors.New("invalid target")
	}
	if err = validateRegistryObject(d, typ.Elem()); err != nil {
		return err
	}
	var extra any
	if err = d.Decode(&extra); err != io.EOF {
		return errors.New("invalid JSON")
	}
	return json.Unmarshal(raw, dst)
}
func registryFieldError(w http.ResponseWriter, code string, fields ...string) {
	identityhttp.WriteIdentityJSON(w, http.StatusUnprocessableEntity, struct {
		Code   string   `json:"code"`
		Fields []string `json:"fields"`
	}{code, fields})
}
func (h *RegistryHandler) authorize(w http.ResponseWriter, r *http.Request, write bool) (string, bool) {
	w.Header().Set("Cache-Control", "no-store")
	_, token, err := h.Guard.Private(r, domain.RoleAdministrator, write)
	if err != nil {
		identityhttp.WriteIdentityFailure(w, err)
		return "", false
	}
	return token, true
}
func (h *RegistryHandler) Properties(w http.ResponseWriter, r *http.Request) {
	if _, ok := h.authorize(w, r, r.Method == http.MethodPost); !ok {
		return
	}
	switch r.Method {
	case http.MethodGet:
		p, err := h.Registry.ListProperties(r.Context())
		if err != nil {
			registryError(w, err)
			return
		}
		identityhttp.WriteIdentityJSON(w, 200, p)
	case http.MethodPost:
		var body struct {
			Name string `json:"name"`
			Pin  struct {
				Latitude  *float64 `json:"latitude"`
				Longitude *float64 `json:"longitude"`
			} `json:"pin"`
			StreetAddress string  `json:"street_address"`
			District      string  `json:"district"`
			Province      string  `json:"province"`
			Department    string  `json:"department"`
			Reference     *string `json:"reference"`
		}
		if decodeRegistry(r, &body) != nil {
			registryError(w, postgres.ErrRegistryInvalid)
			return
		}
		if body.Pin.Latitude == nil || body.Pin.Longitude == nil || *body.Pin.Latitude < -90 || *body.Pin.Latitude > 90 || *body.Pin.Longitude < -180 || *body.Pin.Longitude > 180 {
			registryFieldError(w, "invalid_pin", "pin")
			return
		}
		required := []string{}
		if strings.TrimSpace(body.Name) == "" {
			required = append(required, "name")
		}
		if strings.TrimSpace(body.StreetAddress) == "" {
			required = append(required, "street_address")
		}
		if strings.TrimSpace(body.District) == "" {
			required = append(required, "district")
		}
		if strings.TrimSpace(body.Province) == "" {
			required = append(required, "province")
		}
		if strings.TrimSpace(body.Department) == "" {
			required = append(required, "department")
		}
		if len(required) > 0 {
			registryFieldError(w, "required_fields", required...)
			return
		}
		p, err := h.Registry.CreateProperty(r.Context(), postgres.PropertyInput{Name: body.Name, Latitude: *body.Pin.Latitude, Longitude: *body.Pin.Longitude, StreetAddress: body.StreetAddress, District: body.District, Province: body.Province, Department: body.Department, Reference: body.Reference})
		if err != nil {
			registryError(w, err)
			return
		}
		identityhttp.WriteIdentityJSON(w, 201, p)
	default:
		w.WriteHeader(405)
	}
}
func (h *RegistryHandler) Property(w http.ResponseWriter, r *http.Request) {
	if _, ok := h.authorize(w, r, r.Method == http.MethodPatch); !ok {
		return
	}
	id := r.PathValue("property_id")
	switch r.Method {
	case http.MethodGet:
		p, err := h.Registry.Property(r.Context(), id)
		if err != nil {
			registryError(w, err)
			return
		}
		identityhttp.WriteIdentityJSON(w, 200, p)
	case http.MethodPatch:
		var body struct {
			Name *string `json:"name"`
		}
		if decodeRegistry(r, &body) != nil {
			registryError(w, postgres.ErrRegistryInvalid)
			return
		}
		if body.Name == nil || strings.TrimSpace(*body.Name) == "" {
			registryFieldError(w, "required_fields", "name")
			return
		}
		p, err := h.Registry.RenameProperty(r.Context(), id, *body.Name)
		if err != nil {
			registryError(w, err)
			return
		}
		identityhttp.WriteIdentityJSON(w, 200, p)
	default:
		w.WriteHeader(405)
	}
}
func (h *RegistryHandler) Units(w http.ResponseWriter, r *http.Request) {
	if _, ok := h.authorize(w, r, true); !ok {
		return
	}
	if r.Method != http.MethodPost {
		w.WriteHeader(405)
		return
	}
	var body postgres.UnitInput
	if decodeRegistry(r, &body) != nil {
		registryError(w, postgres.ErrRegistryInvalid)
		return
	}
	u, err := h.Registry.CreateUnit(r.Context(), r.PathValue("property_id"), body)
	if err != nil {
		registryError(w, err)
		return
	}
	identityhttp.WriteIdentityJSON(w, 201, u)
}
func (h *RegistryHandler) Unit(w http.ResponseWriter, r *http.Request) {
	if _, ok := h.authorize(w, r, r.Method == http.MethodPatch); !ok {
		return
	}
	id := r.PathValue("unit_id")
	switch r.Method {
	case http.MethodGet:
		u, err := h.Registry.Unit(r.Context(), id)
		if err != nil {
			registryError(w, err)
			return
		}
		identityhttp.WriteIdentityJSON(w, 200, u)
	case http.MethodPatch:
		var body struct {
			Name         *string `json:"name"`
			BedroomCount *int    `json:"bedroom_count"`
		}
		if decodeRegistry(r, &body) != nil {
			registryError(w, postgres.ErrRegistryInvalid)
			return
		}
		u, err := h.Registry.UpdateUnit(r.Context(), id, body.Name, body.BedroomCount)
		if err != nil {
			registryError(w, err)
			return
		}
		identityhttp.WriteIdentityJSON(w, 200, u)
	default:
		w.WriteHeader(405)
	}
}
func (h *RegistryHandler) History(w http.ResponseWriter, r *http.Request) {
	token, ok := h.authorize(w, r, false)
	if !ok {
		return
	}
	if r.Method != http.MethodGet {
		w.WriteHeader(405)
		return
	}
	id := r.PathValue("unit_id")
	var history []identityapp.StayHistory
	err := pgx.BeginTxFunc(r.Context(), h.Registry.Pool, pgx.TxOptions{AccessMode: pgx.ReadOnly}, func(tx pgx.Tx) error {
		var exists bool
		if e := tx.QueryRow(r.Context(), `SELECT EXISTS(SELECT 1 FROM rental_units WHERE id::text=$1)`, id).Scan(&exists); e != nil {
			return e
		}
		if !exists {
			return postgres.ErrRegistryNotFound
		}
		var e error
		history, e = identity.NewUnitHistory(h.Sessions, postgres.NewBoundUnitHistoryRepository(tx)).ReadUnitHistory(r.Context(), token, domain.UnitID(id))
		return e
	})
	if err != nil {
		registryError(w, err)
		return
	}
	identityhttp.WriteIdentityJSON(w, 200, struct {
		UnitID  string                    `json:"unit_id"`
		Periods []identityapp.StayHistory `json:"periods"`
	}{id, history})
}
