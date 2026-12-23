package domain

import (
	"crypto/sha256"
	"encoding/binary"
)

// PasswordLimitKey gives known and unknown identifiers the same key format.
func PasswordLimitKey(role Role, identifier string) []byte {
	h := sha256.New()
	for _, part := range []string{"bh-lisenhold:limit:v1", string(role), identifier} {
		var length [8]byte
		binary.BigEndian.PutUint64(length[:], uint64(len(part)))
		_, _ = h.Write(length[:])
		_, _ = h.Write([]byte(part))
	}
	return h.Sum(nil)
}
