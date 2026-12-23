//go:build linux

package main

import "golang.org/x/sys/unix"

const terminalGetMode = unix.TCGETS
const terminalSetMode = unix.TCSETS
