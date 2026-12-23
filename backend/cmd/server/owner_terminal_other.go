//go:build !windows && !linux && !darwin

package main

import (
	"errors"
	"os"
)

func isTerminal(*os.File) bool { return false }

func disableTerminalEcho(*os.File) (func() error, error) {
	return nil, errors.New("owner setup requires a supported terminal")
}
