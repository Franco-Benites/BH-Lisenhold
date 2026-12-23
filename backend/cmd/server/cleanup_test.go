package main

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/adapters/postgres"
)

type enrollmentCleaner struct {
	err   error
	calls int
}

func (c *enrollmentCleaner) CleanupExpiredEnrollments(context.Context) error { c.calls++; return c.err }

type attemptCleaner struct {
	calls int
	now   time.Time
	err   error
}

func (c *attemptCleaner) CleanupExpired(_ context.Context, now time.Time) (postgres.CleanupResult, error) {
	c.calls++
	c.now = now
	return postgres.CleanupResult{}, c.err
}

func TestRuntimeCleanupIncludesAttemptsAndPropagatesFailures(t *testing.T) {
	now := time.Date(2026, 12, 23, 0, 0, 0, 0, time.UTC)
	failure := errors.New("synthetic cleanup failure")
	for _, failingEnrollment := range []bool{false, true} {
		e, a := &enrollmentCleaner{}, &attemptCleaner{}
		if failingEnrollment {
			e.err = failure
		} else {
			a.err = failure
		}
		r := &identityRuntime{repository: e, attempts: a, clock: func() time.Time { return now }}
		if err := r.cleanup(context.Background()); !errors.Is(err, failure) {
			t.Fatalf("failure not reported: %v", err)
		}
		if e.calls != 1 || a.calls != 1 || !a.now.Equal(now) {
			t.Fatal("cleanup did not run both stores with the application clock")
		}
	}
}
