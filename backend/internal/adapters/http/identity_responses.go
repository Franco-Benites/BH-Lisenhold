package http

import (
	"errors"
	"net/http"
	"strconv"
	"time"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

func ReadIdentityJSON[T any](r *http.Request) (T, error) { return readIdentityJSON[T](r) }
func WriteIdentityJSON(w http.ResponseWriter, status int, body any) {
	writeIdentityJSON(w, status, body)
}

func WriteIdentityFailure(w http.ResponseWriter, err error) {
	status, code := http.StatusServiceUnavailable, "identity_unavailable"
	switch {
	case errors.Is(err, application.ErrInvalidSignIn), errors.Is(err, errIdentityRequest):
		status, code = http.StatusBadRequest, "invalid_request"
	case errors.Is(err, application.ErrSessionRequired):
		status, code = http.StatusUnauthorized, "session_required"
	case errors.Is(err, application.ErrForbidden):
		status, code = http.StatusForbidden, "forbidden"
	case errors.Is(err, application.ErrInvalidCSRF):
		status, code = http.StatusForbidden, "invalid_csrf"
	case errors.Is(err, application.ErrInvalidOwnerSetup), errors.Is(err, application.ErrInvalidReplacement):
		status, code = http.StatusForbidden, "forbidden"
	case errors.Is(err, application.ErrInvalidCredentials):
		status, code = http.StatusUnauthorized, "invalid_credentials"
	case errors.Is(err, application.ErrFactorRejected), errors.Is(err, application.ErrInvalidAuthenticatorProof):
		status, code = http.StatusUnauthorized, "invalid_factor"
	case errors.Is(err, application.ErrInvalidChallenge):
		status, code = http.StatusUnauthorized, "attempt_expired"
	case errors.Is(err, application.ErrVerificationFailed):
		status, code = http.StatusForbidden, "verification_failed"
	case errors.Is(err, application.ErrVerificationUnavailable):
		status, code = http.StatusServiceUnavailable, "verification_unavailable"
	case errors.Is(err, application.ErrUnitVacant):
		status, code = http.StatusForbidden, "unit_vacant"
	case errors.Is(err, application.ErrStaleReplacement), errors.Is(err, application.ErrOwnerAlreadyConfigured),
		errors.Is(err, domain.ErrEnrollmentExpired), errors.Is(err, domain.ErrStaleGeneration):
		status, code = http.StatusConflict, "stale_enrollment"
	case errors.Is(err, application.ErrTryLater), errors.Is(err, application.ErrProofRateLimited):
		status, code = http.StatusTooManyRequests, "try_later"
		var signIn *application.SignInLimitError
		var proof *application.ProofRateLimitError
		var wait time.Duration
		if errors.As(err, &signIn) {
			wait = signIn.RetryAfter
		}
		if errors.As(err, &proof) {
			wait = proof.RetryAfter
		}
		seconds := int64((wait + time.Second - 1) / time.Second)
		if seconds < 0 {
			seconds = 0
		}
		w.Header().Set("Retry-After", strconv.FormatInt(seconds, 10))
	}
	writeIdentityError(w, nil, status, code, "")
}
