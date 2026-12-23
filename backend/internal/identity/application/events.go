package application

import "time"

type SignInEventView struct {
	EventID    string    `json:"event_id"`
	StayID     *string   `json:"stay_id"`
	OccurredAt time.Time `json:"occurred_at"`
	SourceIP   string    `json:"source_ip"`
	Outcome    string    `json:"outcome"`
}
type EventPage struct {
	Events     []SignInEventView `json:"events"`
	NextCursor *string           `json:"next_cursor"`
}
