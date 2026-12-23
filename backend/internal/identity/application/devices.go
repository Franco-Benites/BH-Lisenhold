package application

import (
	"context"
	"errors"
	"time"
)

var (
	ErrAccessUnitNotFound   = errors.New("unit not found")
	ErrAccessDeviceNotFound = errors.New("device not found")
	ErrAccessStaleStay      = errors.New("stale stay")
)

type DeviceView struct {
	DeviceID string    `json:"device_id"`
	Label    string    `json:"label"`
	LinkedAt time.Time `json:"linked_at"`
}
type DeviceAccessStore interface {
	ListDevices(context.Context, string) ([]DeviceView, error)
	SignOutDevices(context.Context, string, string, string, bool) error
	ListSignInEvents(context.Context, string, string, string) (EventPage, error)
}
type DeviceAccessService struct{ store DeviceAccessStore }

func NewDeviceAccessService(store DeviceAccessStore) *DeviceAccessService {
	return &DeviceAccessService{store: store}
}
func (s *DeviceAccessService) Devices(ctx context.Context, unit string) ([]DeviceView, error) {
	if s == nil || s.store == nil || unit == "" {
		return nil, ErrInvalidSignIn
	}
	return s.store.ListDevices(ctx, unit)
}
func (s *DeviceAccessService) SignOut(ctx context.Context, unit, stay, device string, all bool) error {
	if s == nil || s.store == nil || unit == "" || stay == "" || (all && device != "") || (!all && device == "") {
		return ErrInvalidSignIn
	}
	return s.store.SignOutDevices(ctx, unit, stay, device, all)
}
func (s *DeviceAccessService) Events(ctx context.Context, unit, stay, cursor string) (EventPage, error) {
	if s == nil || s.store == nil || unit == "" {
		return EventPage{}, ErrInvalidSignIn
	}
	return s.store.ListSignInEvents(ctx, unit, stay, cursor)
}
