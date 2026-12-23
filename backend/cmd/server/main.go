package main

import (
	"context"
	"errors"
	"flag"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	identityhttp "github.com/Franco-Benites/BH-Lisenhold/backend/internal/adapters/http"
)

// Public catalog requests never pass through identity middleware. The catalog
// and owner handlers are supplied by the features that own those routes.
func newServerHandler(catalog, owner http.Handler, identity *identityRuntime) http.Handler {
	mux := http.NewServeMux()
	if catalog == nil {
		catalog = http.NotFoundHandler()
	}
	mux.Handle("/api/v1/catalog/", catalog)
	unavailable := http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		identityhttp.WriteIdentityFailure(w, nil)
	})
	if identity == nil {
		mux.Handle("/api/v1/auth/", unavailable)
		mux.Handle("/api/v1/admin/authenticator", unavailable)
		mux.Handle("/api/v1/admin/authenticator/", unavailable)
		mux.Handle("/api/v1/admin/session/activity", unavailable)
		mux.Handle("/api/v1/unit/me", unavailable)
		if owner != nil {
			mux.Handle("/api/v1/admin/", unavailable)
		}
		return mux
	}
	mux.Handle("/api/v1/auth/", identity.auth)
	mux.Handle("/api/v1/auth/setup/", identity.factors)
	mux.Handle("/api/v1/admin/authenticator", identity.factors)
	mux.Handle("/api/v1/admin/authenticator/", identity.factors)
	mux.Handle("/api/v1/admin/session/activity", identity.activity)
	mux.Handle("/api/v1/unit/me", identity.me)
	if identity.unitDevices != nil {
		mux.Handle("/api/v1/admin/units/{unit_id}/devices", identity.unitDevices)
		mux.Handle("/api/v1/admin/units/{unit_id}/devices/{device_id}/sign-out", identity.unitDevices)
		mux.Handle("/api/v1/admin/units/{unit_id}/devices/sign-out", identity.unitDevices)
		mux.Handle("/api/v1/admin/units/{unit_id}/sign-in-events", identity.unitDevices)
	}
	if identity.unitPassword != nil {
		mux.Handle("/api/v1/admin/units/{unit_id}/password/reveal", identity.unitPassword)
	}
	if identity.unitCredentials != nil {
		handler := *identity.unitCredentials
		if owner != nil {
			handler.Fallback = identity.OwnerOnly(owner)
		}
		mux.Handle("/api/v1/admin/units/", handler)
	}
	if owner != nil {
		mux.Handle("/api/v1/admin/", identity.OwnerOnly(owner))
	}
	return mux
}

func openIdentity(ctx context.Context) (*identityRuntime, *pgxpool.Pool, error) {
	cfg, err := processConfig()
	if err != nil {
		return nil, nil, err
	}
	dsn := os.Getenv("DATABASE_URL")
	if dsn == "" {
		return nil, nil, invalidSetting("DATABASE_URL")
	}
	pool, err := pgxpool.New(ctx, dsn)
	if err != nil {
		return nil, nil, invalidSetting("DATABASE_URL")
	}
	fail := func() (*identityRuntime, *pgxpool.Pool, error) {
		pool.Close()
		return nil, nil, errors.New("identity initialization failed")
	}
	if err := pool.Ping(ctx); err != nil {
		return fail()
	}
	identity, err := newIdentityRuntime(ctx, cfg, pool, resolveEnvironmentSecret)
	if err != nil {
		return fail()
	}
	if err := identity.cleanup(ctx); err != nil {
		return fail()
	}
	return identity, pool, nil
}

func runServer(ctx context.Context, ownerSetup bool, addr, cert, key string) error {
	if !ownerSetup && (cert == "" || key == "") {
		return errors.New("TLS_CERT_FILE and TLS_KEY_FILE are required")
	}
	if ownerSetup {
		startup, cancel := context.WithTimeout(ctx, 15*time.Second)
		identity, pool, err := openIdentity(startup)
		cancel()
		if err != nil {
			return err
		}
		defer pool.Close()
		return runOwnerSetup(ctx, identity.setup, os.Stdin, os.Stdout)
	}
	ticker := time.NewTicker(5 * time.Second)
	defer ticker.Stop()
	recovery := newRecoveryHandler(ctx, newProductionHandler(nil, nil), func(attempt context.Context) (http.Handler, func(), error) {
		identity, pool, err := openIdentity(attempt)
		if err != nil {
			return nil, nil, err
		}
		cleanupCtx, stopCleanup := context.WithCancel(ctx)
		done := make(chan struct{})
		go func() {
			defer close(done)
			identity.cleanupLoop(cleanupCtx)
		}()
		return newProductionHandler(pool, identity), func() {
			stopCleanup()
			<-done
			pool.Close()
		}, nil
	}, ticker.C)
	defer recovery.close()
	server := &http.Server{
		Addr: addr, Handler: recovery,
		ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 15 * time.Second,
		WriteTimeout: 30 * time.Second, IdleTimeout: 60 * time.Second,
		MaxHeaderBytes: 32 << 10,
	}
	stopped := make(chan error, 1)
	go func() { stopped <- server.ListenAndServeTLS(cert, key) }()
	select {
	case err := <-stopped:
		if errors.Is(err, http.ErrServerClosed) {
			return nil
		}
		return errors.New("HTTPS server failed")
	case <-ctx.Done():
		shutdown, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		return shutdownHTTPServer(shutdown, server)
	}
}

// Force-close requests that outlive the graceful deadline before releasing
// their database resources.
func shutdownHTTPServer(ctx context.Context, server *http.Server) error {
	if err := server.Shutdown(ctx); err != nil {
		_ = server.Close()
		return err
	}
	return nil
}

func main() {
	ownerSetup := flag.Bool("owner-setup", false, "provision the initial owner through an interactive terminal")
	flag.Parse()
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	addr := os.Getenv("LISTEN_ADDR")
	if addr == "" {
		addr = "127.0.0.1:8443"
	}
	if err := runServer(ctx, *ownerSetup, addr, os.Getenv("TLS_CERT_FILE"), os.Getenv("TLS_KEY_FILE")); err != nil {
		log.Print(err)
		os.Exit(1)
	}
}
