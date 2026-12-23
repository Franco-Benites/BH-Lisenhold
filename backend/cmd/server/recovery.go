package main

import (
	"context"
	"log"
	"net/http"
	"sync"
	"time"
)

type recoveryHandler struct {
	mu      sync.RWMutex
	handler http.Handler
	release func()
	cancel  context.CancelFunc
	done    chan struct{}
	once    sync.Once
}

// newRecoveryHandler publishes a complete handler only after initialization succeeds.
// The read lock keeps its resources alive until each active request returns.
func newRecoveryHandler(ctx context.Context, fallback http.Handler, open func(context.Context) (http.Handler, func(), error), ticks <-chan time.Time) *recoveryHandler {
	ctx, cancel := context.WithCancel(ctx)
	r := &recoveryHandler{handler: fallback, cancel: cancel, done: make(chan struct{})}
	go func() {
		defer close(r.done)
		for {
			attempt, cancelAttempt := context.WithTimeout(ctx, 15*time.Second)
			handler, release, err := open(attempt)
			cancelAttempt()
			if err == nil {
				r.mu.Lock()
				if ctx.Err() == nil {
					r.handler, r.release = handler, release
					release = nil
				}
				r.mu.Unlock()
				if release != nil {
					release()
				}
				return
			}
			if ctx.Err() != nil {
				return
			}
			log.Print("Identity is unavailable. Private routes will return 503.")
			select {
			case <-ctx.Done():
				return
			case _, ok := <-ticks:
				if !ok {
					return
				}
			}
		}
	}()
	return r
}

func (r *recoveryHandler) ServeHTTP(w http.ResponseWriter, req *http.Request) {
	r.mu.RLock()
	defer r.mu.RUnlock()
	r.handler.ServeHTTP(w, req)
}

func (r *recoveryHandler) close() {
	r.once.Do(func() {
		r.cancel()
		<-r.done
		r.mu.Lock()
		defer r.mu.Unlock()
		if r.release != nil {
			r.release()
		}
	})
}
