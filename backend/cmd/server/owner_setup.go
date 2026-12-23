package main

import (
	"context"
	"crypto/subtle"
	"errors"
	"fmt"
	"io"
	"os"
	"os/signal"
	"strings"
	"sync"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
)

type ownerProvisioner interface {
	Provision(context.Context, string, []byte) (string, error)
}

// runOwnerSetup requires an interactive terminal so credentials and the setup
// authorization cannot be redirected into ordinary process logs.
func runOwnerSetup(ctx context.Context, service ownerProvisioner, in, out *os.File) error {
	if !isTerminal(in) || !isTerminal(out) {
		return errors.New("owner setup requires an interactive terminal")
	}
	return runOwnerSetupInput(ctx, service, in, out, func(prompt string) ([]byte, error) {
		return readProtectedSetupLine(in, out, prompt, func() (func() error, error) {
			interrupts := make(chan os.Signal, 1)
			signal.Notify(interrupts, os.Interrupt)
			restore, err := disableTerminalEcho(in)
			if err != nil {
				signal.Stop(interrupts)
				return nil, err
			}
			guard := guardSetupEcho(restore, interrupts, func() { os.Exit(130) })
			return func() error {
				signal.Stop(interrupts)
				return guard()
			}, nil
		})
	})
}

// Restore terminal settings before terminating on an interrupt.
func guardSetupEcho(restore func() error, interrupts <-chan os.Signal, terminate func()) func() error {
	var restoreOnce, stopOnce sync.Once
	var restoreErr error
	restoreSafely := func() error {
		restoreOnce.Do(func() { restoreErr = restore() })
		return restoreErr
	}
	done := make(chan struct{})
	go func() {
		select {
		case <-interrupts:
			_ = restoreSafely()
			terminate()
		case <-done:
		}
	}()
	return func() error {
		stopOnce.Do(func() { close(done) })
		return restoreSafely()
	}
}

func readProtectedSetupLine(in io.Reader, out io.Writer, prompt string, disableEcho func() (func() error, error)) ([]byte, error) {
	restore, err := disableEcho()
	if err != nil {
		return nil, err
	}
	if _, err := fmt.Fprint(out, prompt); err != nil {
		_ = restore()
		return nil, err
	}
	password, readErr := readSetupLine(in)
	restoreErr := restore()
	_, _ = fmt.Fprintln(out)
	if readErr != nil || restoreErr != nil {
		clear(password)
		if readErr != nil {
			return nil, readErr
		}
		return nil, restoreErr
	}
	return password, nil
}

func runOwnerSetupInput(ctx context.Context, service ownerProvisioner, in io.Reader, out io.Writer, readPassword func(string) ([]byte, error)) error {
	if _, err := fmt.Fprint(out, "Owner email: "); err != nil {
		return err
	}
	email, err := readSetupLine(in)
	if err != nil {
		return err
	}
	password, err := readPassword("Owner password: ")
	if err != nil {
		return err
	}
	defer clear(password)
	confirmation, err := readPassword("Confirm password: ")
	if err != nil {
		return err
	}
	defer clear(confirmation)
	if len(password) == 0 || subtle.ConstantTimeCompare(password, confirmation) != 1 {
		return application.ErrInvalidOwnerSetup
	}
	token, err := service.Provision(ctx, strings.TrimSpace(string(email)), password)
	if err != nil {
		return err
	}
	_, err = fmt.Fprintf(out, "Enter this one-time authorization into the protected setup context:\n%s\n", token)
	return err
}

// Read one byte at a time to avoid buffering password input before echo is disabled.
func readSetupLine(in io.Reader) ([]byte, error) {
	const maxInput = 4096
	var result []byte
	var b [1]byte
	for len(result) < maxInput {
		if _, err := io.ReadFull(in, b[:]); err != nil {
			clear(result)
			return nil, err
		}
		if b[0] == '\n' {
			if len(result) > 0 && result[len(result)-1] == '\r' {
				result = result[:len(result)-1]
			}
			return result, nil
		}
		result = append(result, b[0])
	}
	clear(result)
	return nil, errors.New("setup input exceeds the permitted length")
}
