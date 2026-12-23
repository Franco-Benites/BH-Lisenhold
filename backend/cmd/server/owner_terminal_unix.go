//go:build linux || darwin

package main

import (
	"os"

	"golang.org/x/sys/unix"
)

func isTerminal(file *os.File) bool {
	if file == nil {
		return false
	}
	_, err := unix.IoctlGetTermios(int(file.Fd()), terminalGetMode)
	return err == nil
}

func disableTerminalEcho(file *os.File) (func() error, error) {
	fd := int(file.Fd())
	mode, err := unix.IoctlGetTermios(fd, terminalGetMode)
	if err != nil {
		return nil, err
	}
	original := *mode
	mode.Lflag &^= unix.ECHO
	if err := unix.IoctlSetTermios(fd, terminalSetMode, mode); err != nil {
		return nil, err
	}
	return func() error { return unix.IoctlSetTermios(fd, terminalSetMode, &original) }, nil
}
