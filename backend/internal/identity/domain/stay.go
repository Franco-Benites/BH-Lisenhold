package domain

import (
	"errors"
	"strings"
	"time"
)

var ErrInvalidStayDate = errors.New("invalid stay date")

func validDate(value string) bool {
	d, err := time.Parse(time.DateOnly, value)
	return err == nil && d.Format(time.DateOnly) == value
}

// ArrivalProposal validates a vacant unit's prospective arrival without changing state.
func ArrivalProposal(name, date, lastDeparture, today string) (string, string, error) {
	name = strings.TrimSpace(name)
	if !validDate(today) || (lastDeparture != "" && (!validDate(lastDeparture) || lastDeparture > today)) {
		return "", "", ErrInvalidStayDate
	}
	if name == "" {
		if date != "" {
			return "", "", ErrInvalidStayDate
		}
		return "", "", nil
	}
	if date == "" {
		date = today
	}
	if !validDate(date) || date > today || (lastDeparture != "" && date < lastDeparture) {
		return "", "", ErrInvalidStayDate
	}
	return name, date, nil
}
