//go:build darwin

package main

import "golang.org/x/sys/unix"

const terminalGetMode = unix.TIOCGETA
const terminalSetMode = unix.TIOCSETA
