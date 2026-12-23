package domain

import (
	"crypto/sha256"
	"encoding/binary"
)

// ReplacementBinding ties a random confirmation context to its owner, session
// and factor generation. The length-prefixed encoding is stable for stored rows.
func ReplacementBinding(session SessionID, admin AdministratorID, generation int64, random []byte) []byte {
	h := sha256.New()
	part := func(b []byte) {
		var length [8]byte
		binary.BigEndian.PutUint64(length[:], uint64(len(b)))
		_, _ = h.Write(length[:])
		_, _ = h.Write(b)
	}
	part([]byte("bh-lisenhold:replacement-binding:v1"))
	part([]byte(admin))
	part([]byte(session))
	var gen [8]byte
	binary.BigEndian.PutUint64(gen[:], uint64(generation))
	_, _ = h.Write(gen[:])
	part(random)
	return h.Sum(nil)
}
