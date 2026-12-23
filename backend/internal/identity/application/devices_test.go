package application

import (
	"context"
	"errors"
	"testing"
)

type deviceStoreProbe struct {
	calls              int
	unit, stay, device string
	all                bool
}

func (p *deviceStoreProbe) ListDevices(context.Context, string) ([]DeviceView, error) {
	p.calls++
	return []DeviceView{}, nil
}
func (p *deviceStoreProbe) SignOutDevices(_ context.Context, unit, stay, device string, all bool) error {
	p.calls++
	p.unit, p.stay, p.device, p.all = unit, stay, device, all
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
	if err := s.SignOut(context.Background(), "u", "s", "d", false); err != nil || p.calls != 1 || p.unit != "u" || p.stay != "s" || p.device != "d" || p.all {
		t.Fatalf("single command: %v, probe %#v", err, p)
	}
	if err := s.SignOut(context.Background(), "u", "s", "", true); err != nil || p.calls != 2 || p.unit != "u" || p.stay != "s" || p.device != "" || !p.all {
		t.Fatalf("all command: %v, probe %#v", err, p)
	}
}
