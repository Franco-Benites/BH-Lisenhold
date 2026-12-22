package http

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"mime"
	"net/http"
	"net/netip"
	"reflect"
	"regexp"
	"slices"
	"strings"
	"unicode"
	"unicode/utf8"
)

// Identity commands contain only short, flat form fields. Bound the complete
// message, including trailing bytes, even when Content-Length is absent.
const maxIdentityBody = 64 << 10

var (
	errIdentityRequest = errors.New("invalid_request")
	identityFieldName  = regexp.MustCompile(`^[a-z][a-z0-9]*(_[a-z0-9]+)*$`)
)

// An ID is a reference, never a number or proof of authorization.
type identityID string

func (id *identityID) UnmarshalJSON(data []byte) error {
	var value string
	if json.Unmarshal(data, &value) != nil || value == "" || strings.TrimSpace(value) != value || strings.IndexFunc(value, unicode.IsControl) >= 0 {
		return errIdentityRequest
	}
	*id = identityID(value)
	return nil
}

// T is a private, flat request struct. Its exact JSON tags define the
// accepted keys. Fields tagged omitempty may be absent, but never null.
func readIdentityJSON[T any](r *http.Request) (T, error) {
	var zero, command T
	media, params, err := mime.ParseMediaType(r.Header.Get("Content-Type"))
	if err != nil || media != "application/json" || len(r.Header.Values("Content-Type")) != 1 ||
		len(r.Header.Values("Content-Encoding")) != 0 ||
		(len(params) != 0 && (len(params) != 1 || !strings.EqualFold(params["charset"], "utf-8"))) {
		return zero, errIdentityRequest
	}
	body, err := io.ReadAll(io.LimitReader(r.Body, maxIdentityBody+1))
	if err != nil || len(body) > maxIdentityBody || !utf8.Valid(body) {
		return zero, errIdentityRequest
	}
	if !decodeIdentityObject(body, reflect.ValueOf(&command).Elem()) || r.Context().Err() != nil {
		return zero, errIdentityRequest
	}
	return command, nil
}

// encoding/json normally folds case and accepts duplicate keys. Consume each
// declared key once, before passing its value to the typed field decoder.
func decodeIdentityObject(body []byte, dst reflect.Value) bool {
	dec := json.NewDecoder(bytes.NewReader(body))
	if start, err := dec.Token(); err != nil || start != json.Delim('{') || dst.Kind() != reflect.Struct {
		return false
	}
	fields := make(map[string]int, dst.NumField())
	for i := 0; i < dst.NumField(); i++ {
		field := dst.Type().Field(i)
		name, _, _ := strings.Cut(field.Tag.Get("json"), ",")
		if !field.IsExported() || !identityFieldName.MatchString(name) {
			return false
		}
		fields[name] = i
	}
	for dec.More() {
		key, err := dec.Token()
		name, _ := key.(string)
		index, ok := fields[name]
		if err != nil || !ok {
			return false
		}
		delete(fields, name)
		var raw json.RawMessage
		if dec.Decode(&raw) != nil {
			return false
		}
		switch raw[0] {
		case '{', '[', 'n': // Objects, arrays and null are not form values.
			return false
		}
		if json.Unmarshal(raw, dst.Field(index).Addr().Interface()) != nil {
			return false
		}
	}
	for _, index := range fields {
		if !strings.HasSuffix(dst.Type().Field(index).Tag.Get("json"), ",omitempty") {
			return false
		}
	}
	end, err := dec.Token()
	return err == nil && end == json.Delim('}') && dec.Decode(new(json.RawMessage)) == io.EOF
}

func identityClientAddress(r *http.Request, trusted string) (string, error) {
	var proxies []netip.Prefix
	if trusted != "" {
		for _, value := range strings.Split(trusted, ",") {
			prefix, err := netip.ParsePrefix(strings.TrimSpace(value))
			if err != nil {
				return "", errIdentityRequest
			}
			proxies = append(proxies, prefix)
		}
	}
	return identityPeerAddress(r, proxies)
}

// The trusted ingress must replace X-Forwarded-For with one address.
// A chain or repeated header cannot establish that it did so.
func identityPeerAddress(r *http.Request, proxies []netip.Prefix) (string, error) {
	peer, err := netip.ParseAddrPort(r.RemoteAddr)
	if err != nil || peer.Addr().Zone() != "" {
		return "", errIdentityRequest
	}
	addr := peer.Addr().Unmap()
	trusted := false
	for _, proxy := range proxies {
		// Compare the peer and network in the same address family. A
		// mapped /96 would trust every IPv4 peer, just like 0.0.0.0/0.
		if proxy.Addr().Is4In6() && proxy.Bits() >= 96 {
			proxy = netip.PrefixFrom(proxy.Addr().Unmap(), proxy.Bits()-96)
		}
		if proxy.Bits() <= 0 || proxy != proxy.Masked() {
			return "", errIdentityRequest
		}
		trusted = trusted || proxy.Contains(addr)
	}
	if !trusted {
		return addr.String(), nil
	}
	values := r.Header.Values("X-Forwarded-For")
	if len(values) == 0 || len(values) == 1 && values[0] == "" {
		return addr.String(), nil
	}
	if len(values) != 1 {
		return "", errIdentityRequest
	}
	client, err := netip.ParseAddr(strings.TrimSpace(values[0]))
	if err != nil || client.Zone() != "" {
		return "", errIdentityRequest
	}
	return client.Unmap().String(), nil
}

type identityFailure struct {
	Code   string   `json:"code"`
	Fields []string `json:"fields,omitempty"`
}

var identityCodes = map[int][]string{
	400: {"invalid_request"},
	401: {"session_required", "invalid_credentials", "invalid_factor", "attempt_expired"},
	403: {"forbidden", "invalid_csrf", "verification_failed", "unit_vacant"},
	404: {"unit_not_found", "device_not_found"},
	409: {"stale_enrollment", "stale_credential", "stale_stay", "closure_required", "password_unset"},
	422: {"confirmation_required", "combined_handover", "invalid_stay_date", "password_required", "password_unchanged", "password_reused"},
	429: {"try_later"},
	503: {"verification_unavailable", "identity_unavailable"},
}

// Only contract names may be disclosed. Never pass through parser errors,
// provider diagnostics or unknown keys supplied by the caller.
func writeIdentityError(w http.ResponseWriter, log io.Writer, status int, code, _ string, fields ...string) {
	if !slices.Contains(identityCodes[status], code) {
		status, code = http.StatusServiceUnavailable, "identity_unavailable"
	}
	failure := identityFailure{Code: code}
	if status == 400 || status == 422 {
		for _, name := range fields {
			switch name {
			case "email", "password", "username", "turnstile_token", "attempt_id", "method", "code",
				"expected_version", "new_password", "occupant_name", "move_in_date", "move_out_date",
				"confirm_end", "expected_stay_id", "scope", "stay_id", "cursor":
				if !slices.Contains(failure.Fields, name) {
					failure.Fields = append(failure.Fields, name)
				}
			}
		}
	}
	if log != nil {
		fmt.Fprintf(log, "identity request failed status=%d\n", status)
	}
	writeIdentityJSON(w, status, failure)
}

// Response DTOs use string IDs and time.Time's RFC 3339 JSON encoding.
// Marshal before committing headers to avoid a partial successful response.
func writeIdentityJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Cache-Control", "no-store")
	if status == http.StatusNoContent {
		w.WriteHeader(status)
		return
	}
	body, err := json.Marshal(payload)
	if err != nil {
		status = http.StatusServiceUnavailable
		body = []byte(`{"code":"identity_unavailable"}`)
	}
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_, _ = w.Write(body)
}
