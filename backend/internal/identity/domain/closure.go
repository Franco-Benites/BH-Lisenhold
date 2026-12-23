package domain

import "errors"

var ErrClosureConfirmation = errors.New("closure confirmation required")

// DepartureProposal validates an explicitly selected departure in the portfolio calendar.
func DepartureProposal(confirm bool, date, arrival, today string) (string, error) {
	if !confirm {
		return "", ErrClosureConfirmation
	}
	if !validDate(today) || !validDate(arrival) || arrival > today {
		return "", ErrInvalidStayDate
	}
	if date == "" {
		date = today
	}
	if !validDate(date) || date < arrival || date > today {
		return "", ErrInvalidStayDate
	}
	return date, nil
}
