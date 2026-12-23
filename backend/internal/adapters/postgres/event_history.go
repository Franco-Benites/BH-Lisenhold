package postgres

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"time"
)

type eventCursor struct {
	Unit string    `json:"u"`
	Stay string    `json:"s"`
	At   time.Time `json:"t"`
	ID   string    `json:"i"`
}

func decodeEventCursor(raw, unit, stay string) (eventCursor, error) {
	var c eventCursor
	if len(raw) > 2048 {
		return c, application.ErrInvalidSignIn
	}
	b, err := base64.RawURLEncoding.DecodeString(raw)
	if err != nil {
		return c, application.ErrInvalidSignIn
	}
	if json.Unmarshal(b, &c) != nil || c.Unit != unit || c.Stay != stay || c.At.IsZero() || !uuidFormat.MatchString(c.ID) {
		return eventCursor{}, application.ErrInvalidSignIn
	}
	return c, nil
}
func (r *DeviceAccessRepository) ListSignInEvents(ctx context.Context, unit, stay, cursor string) (application.EventPage, error) {
	page := application.EventPage{Events: []application.SignInEventView{}}
	if stay != "" && !uuidFormat.MatchString(stay) {
		return page, application.ErrInvalidSignIn
	}
	var after eventCursor
	var err error
	if cursor != "" {
		after, err = decodeEventCursor(cursor, unit, stay)
		if err != nil {
			return page, err
		}
	}
	account, _, err := r.account(ctx, unit)
	if err != nil {
		return page, err
	}
	var stayFilter, at, id any
	if stay != "" {
		stayFilter = stay
	}
	if cursor != "" {
		at = after.At
		id = after.ID
	}
	rows, err := r.pool.Query(ctx, `SELECT event_id::text,stay_id::text,occurred_at,host(source_ip),outcome FROM unit_sign_in_events WHERE account_id=$1 AND ($2::uuid IS NULL OR stay_id=$2::uuid) AND ($3::timestamptz IS NULL OR (occurred_at,event_id)<($3::timestamptz,$4::uuid)) ORDER BY occurred_at DESC,event_id DESC LIMIT 51`, string(account), stayFilter, at, id)
	if err != nil {
		return page, err
	}
	defer rows.Close()
	for rows.Next() {
		var e application.SignInEventView
		if err = rows.Scan(&e.EventID, &e.StayID, &e.OccurredAt, &e.SourceIP, &e.Outcome); err != nil {
			return page, err
		}
		page.Events = append(page.Events, e)
	}
	if err = rows.Err(); err != nil {
		return page, err
	}
	if len(page.Events) > 50 {
		page.Events = page.Events[:50]
		last := page.Events[49]
		b, _ := json.Marshal(eventCursor{unit, stay, last.OccurredAt, last.EventID})
		c := base64.RawURLEncoding.EncodeToString(b)
		page.NextCursor = &c
	}
	return page, nil
}
