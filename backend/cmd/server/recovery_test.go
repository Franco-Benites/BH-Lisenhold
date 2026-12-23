package main

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"sync/atomic"
	"testing"
	"time"
)

func TestRecoveryPublishesHandlerAfterRetry(t *testing.T) {
	ticks := make(chan time.Time)
	attempts := make(chan int, 2)
	var count atomic.Int32
	closed := make(chan struct{})
	recovery := newRecoveryHandler(context.Background(), http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(http.StatusServiceUnavailable) }), func(context.Context) (http.Handler, func(), error) {
		n := int(count.Add(1))
		attempts <- n
		if n == 1 {
			return nil, nil, errors.New("unavailable")
		}
		return http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(http.StatusOK) }), func() { close(closed) }, nil
	}, ticks)
	defer recovery.close()
	<-attempts
	response := httptest.NewRecorder()
	recovery.ServeHTTP(response, httptest.NewRequest(http.MethodGet, "/", nil))
	if response.Code != http.StatusServiceUnavailable {
		t.Fatalf("before retry: %d", response.Code)
	}
	ticks <- time.Now()
	<-attempts
	deadline := time.After(time.Second)
	for {
		response = httptest.NewRecorder()
		recovery.ServeHTTP(response, httptest.NewRequest(http.MethodGet, "/", nil))
		if response.Code == http.StatusOK {
			break
		}
		select {
		case <-deadline:
			t.Fatal("handler not published")
		default:
			time.Sleep(time.Millisecond)
		}
	}
	recovery.close()
	select {
	case <-closed:
	default:
		t.Fatal("resource not closed")
	}
}

func TestRecoveryStopsBeforeInitialization(t *testing.T) {
	ticks := make(chan time.Time)
	attempts := make(chan struct{}, 1)
	var count atomic.Int32
	recovery := newRecoveryHandler(context.Background(), http.NotFoundHandler(), func(ctx context.Context) (http.Handler, func(), error) {
		count.Add(1)
		attempts <- struct{}{}
		return nil, nil, errors.New("unavailable")
	}, ticks)
	<-attempts
	recovery.close()
	if got := count.Load(); got != 1 {
		t.Fatalf("attempts = %d", got)
	}
}

func TestShutdownCancelsRequestBeforeRecoveryRelease(t *testing.T) {
	started, finished := make(chan struct{}), make(chan struct{})
	recovery := newRecoveryHandler(context.Background(), http.NotFoundHandler(), func(context.Context) (http.Handler, func(), error) {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			close(started)
			<-r.Context().Done()
			close(finished)
		}), func() {}, nil
	}, make(chan time.Time))
	<-recovery.done
	server := httptest.NewServer(recovery)
	defer server.Close()
	clientDone := make(chan struct{})
	go func() {
		defer close(clientDone)
		response, err := server.Client().Get(server.URL)
		if err == nil {
			response.Body.Close()
		}
	}()
	<-started
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if err := shutdownHTTPServer(ctx, server.Config); !errors.Is(err, context.Canceled) {
		t.Fatalf("shutdown error: %v", err)
	}
	closed := make(chan struct{})
	go func() { recovery.close(); close(closed) }()
	select {
	case <-closed:
	case <-time.After(time.Second):
		t.Fatal("shutdown kept resources locked by request")
	}
	<-finished
	<-clientDone
}

func TestRecoveryWaitsForActiveRequestBeforeRelease(t *testing.T) {
	started := make(chan struct{})
	finish := make(chan struct{})
	released := make(chan struct{})
	initialized := make(chan struct{})
	recovery := newRecoveryHandler(context.Background(), http.NotFoundHandler(), func(context.Context) (http.Handler, func(), error) {
		defer close(initialized)
		return http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { close(started); <-finish }), func() { close(released) }, nil
	}, make(chan time.Time))
	<-initialized
	// Synchronize on publication before starting the blocking request.
	for {
		recovery.mu.RLock()
		ready := recovery.release != nil
		recovery.mu.RUnlock()
		if ready {
			break
		}
		time.Sleep(time.Millisecond)
	}
	requestDone := make(chan struct{})
	go func() {
		defer close(requestDone)
		recovery.ServeHTTP(httptest.NewRecorder(), httptest.NewRequest(http.MethodGet, "/", nil))
	}()
	<-started
	closeDone := make(chan struct{})
	go func() { defer close(closeDone); recovery.close() }()
	select {
	case <-released:
		t.Fatal("released during request")
	default:
	}
	close(finish)
	<-requestDone
	<-closeDone
	select {
	case <-released:
	default:
		t.Fatal("resource not released")
	}
}
