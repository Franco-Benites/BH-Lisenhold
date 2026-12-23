package application

import (
	"context"
	"errors"
	"testing"
)

type deviceStoreProbe struct{ calls int }

func (p *deviceStoreProbe) ListDevices(context.Context, string) ([]DeviceView, error) {
	p.calls++
	return []DeviceView{}, nil
}
func (p *deviceStoreProbe) SignOutDevices(context.Context, string, string, string, bool) error {
	p.calls++
	return nil
}
func (p *deviceStoreProbe) ListSignInEvents(context.Context, string, string, string) (EventPage, error) {
	p.calls++
	return EventPage{}, nil
}
func TestDeviceCommandsRequireExplicitScope(t *testing.T) {
	p := &deviceStoreProbe{}
	s := NewDeviceAccessService(p)
	for _, tc := range []struct {
		unit, stay, device string
		all                bool
	}{{"u", "", "d", false}, {"u", "s", "", false}, {"u", "s", "d", true}, {"", "s", "d", false}} {
		if err := s.SignOut(context.Background(), tc.unit, tc.stay, tc.device, tc.all); !errors.Is(err, ErrInvalidSignIn) {
			t.Fatalf("invalid command: %v", err)
		}
	}
	if p.calls != 0 {
		t.Fatalf("invalid commands reached storage: %d", p.calls)
	}
	if err := s.SignOut(context.Background(), "u", "s", "", true); err != nil || p.calls != 1 {
		t.Fatalf("all command: %v, calls %d", err, p.calls)
	}
}
