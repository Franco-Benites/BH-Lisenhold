package application

import (
	"context"
	"errors"
	"net/netip"
	"time"
)

var ErrProofRateLimited = errors.New("authentication proof temporarily limited")

type ProofRateLimitError struct{ RetryAfter time.Duration }

func (e *ProofRateLimitError) Error() string { return ErrProofRateLimited.Error() }
func (e *ProofRateLimitError) Unwrap() error { return ErrProofRateLimited }

type ProofReservation struct {
	ID         int64
	RetryAfter time.Duration
}

// ProofLimiter reserves capacity before checking a factor. Failed proofs
// consume the reservation, while successful or unavailable checks release it.
type ProofLimiter interface {
	ReserveProof(context.Context, []byte, netip.Addr, time.Time) (ProofReservation, error)
	FailProof(context.Context, []byte, int64, time.Time) error
	ReleaseProof(context.Context, int64) error
}

// proofAccounting finishes an already reserved proof even if the caller disconnects.
type proofAccounting struct {
	ctx     context.Context
	limiter ProofLimiter
	id      int64
	done    bool
}

func (p *proofAccounting) release() error {
	if p.done {
		return nil
	}
	ctx, cancel := cleanupContext(p.ctx)
	defer cancel()
	if err := p.limiter.ReleaseProof(ctx, p.id); err != nil {
		return err
	}
	p.done = true
	return nil
}

func (p *proofAccounting) fail(key []byte, now time.Time) error {
	ctx, cancel := cleanupContext(p.ctx)
	defer cancel()
	if err := p.limiter.FailProof(ctx, key, p.id, now); err != nil {
		return err
	}
	p.done = true
	return nil
}
