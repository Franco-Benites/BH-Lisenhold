package main

import (
	"bytes"
	"context"
	"errors"
	"io"
	"os"
	"strings"
	"testing"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
)

type recordingProvisioner struct {
	calls    int
	email    string
	password []byte
	err      error
}

func (p *recordingProvisioner) Provision(_ context.Context, email string, password []byte) (string, error) {
	p.calls++
	p.email, p.password = email, bytes.Clone(password)
	return "synthetic-setup-authorization", p.err
}

func TestOwnerSetupInputProtectsPasswordAndRequiresConfirmation(t *testing.T) {
	for _, tc := range []struct {
		name, confirmation string
		wantCalls          int
	}{
		{"matching", "synthetic-password", 1},
		{"different", "different-password", 0},
	} {
		t.Run(tc.name, func(t *testing.T) {
			p := &recordingProvisioner{}
			var out bytes.Buffer
			passwords := [][]byte{[]byte("synthetic-password"), []byte(tc.confirmation)}
			err := runOwnerSetupInput(context.Background(), p, strings.NewReader("owner@example.test\n"), &out, func(prompt string) ([]byte, error) {
				_, _ = out.WriteString(prompt)
				pwd := passwords[0]
				passwords = passwords[1:]
				return pwd, nil
			})
			if p.calls != tc.wantCalls || strings.Contains(out.String(), "synthetic-password") {
				t.Fatal("password exposed or unexpected provisioning")
			}
			if tc.wantCalls == 0 {
				if !errors.Is(err, application.ErrInvalidOwnerSetup) || strings.Contains(out.String(), "synthetic-setup-authorization") {
					t.Fatal("mismatch produced an authorization")
				}
			} else if err != nil || p.email != "owner@example.test" || string(p.password) != "synthetic-password" ||
				!strings.Contains(out.String(), "synthetic-setup-authorization") {
				t.Fatalf("provisioning failed: %v", err)
			}
		})
	}
}

func TestOwnerSetupRejectsRedirectedTerminal(t *testing.T) {
	if err := runOwnerSetup(context.Background(), &recordingProvisioner{}, nil, nil); err == nil {
		t.Fatal("noninteractive setup was accepted")
	}
}

type setupPromptWriter struct {
	echoDisabled *bool
	promptSeen   bool
}

func (w *setupPromptWriter) Write(p []byte) (int, error) {
	if strings.Contains(string(p), "Password:") {
		if !*w.echoDisabled {
			return 0, errors.New("password prompt displayed while echo enabled")
		}
		w.promptSeen = true
	}
	return len(p), nil
}

func TestProtectedSetupLineDisablesEchoBeforePromptAndRestoresOnError(t *testing.T) {
	disabled := false
	out := &setupPromptWriter{echoDisabled: &disabled}
	disable := func() (func() error, error) {
		disabled = true
		return func() error { disabled = false; return nil }, nil
	}
	_, err := readProtectedSetupLine(strings.NewReader(""), out, "Password: ", disable)
	if !errors.Is(err, io.EOF) || disabled || !out.promptSeen {
		t.Fatal("terminal echo was not protected and restored around the prompt")
	}
}

func TestSetupEchoRestoredBeforeInterruptTermination(t *testing.T) {
	interrupts := make(chan os.Signal, 1)
	restored := make(chan struct{})
	terminated := make(chan struct{})
	restore := guardSetupEcho(func() error {
		close(restored)
		return nil
	}, interrupts, func() { close(terminated) })
	interrupts <- os.Interrupt
	<-terminated
	select {
	case <-restored:
	default:
		t.Fatal("terminal was not restored before termination")
	}
	if err := restore(); err != nil {
		t.Fatal(err)
	}
}
