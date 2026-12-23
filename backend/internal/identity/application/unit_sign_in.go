package application

import (
	"context"
	"errors"
	"strings"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

type UnitSignInRequest struct {
	SignInRequest
	ClientHandle string
	DeviceLabel  string
}

// SignInUnit verifies credentials before checking vacancy and commits the
// current stay, device link, session and success event together.
func (s *AuthenticationService) SignInUnit(ctx context.Context, req UnitSignInRequest) (BrowserSession, error) {
	if len(req.DeviceLabel) > 100 || strings.TrimSpace(req.DeviceLabel) == "" {
		return BrowserSession{}, ErrInvalidSignIn
	}
	login, err := s.prepare(ctx, domain.RoleUnit, req.SignInRequest)
	if err != nil {
		return BrowserSession{}, err
	}
	unit := login.account.Unit
	if unit == nil || unit.Credential == nil || unit.Account.CredentialVersion <= 0 {
		return BrowserSession{}, s.fail(ctx, login, UnitSignInDenied, ErrInvalidCredentials)
	}
	if unit.Stay == nil {
		err := s.completion.Committer.CheckVacantUnit(ctx, unit.Account.ID, unit.Account.CredentialVersion)
		if errors.Is(err, ErrUnitVacant) {
			return BrowserSession{}, s.fail(ctx, login, UnitSignInVacant, ErrUnitVacant)
		}
		if errors.Is(err, domain.ErrCredentialMismatch) {
			return BrowserSession{}, s.fail(ctx, login, UnitSignInDenied, ErrInvalidCredentials)
		}
		return BrowserSession{}, s.fail(ctx, login, UnitSignInOverloaded, ErrIdentityUnavailable)
	}
	view, grant, err := s.newSession(domain.RoleUnit)
	if err != nil {
		return BrowserSession{}, s.fail(ctx, login, UnitSignInOverloaded, ErrIdentityUnavailable)
	}
	handle := req.ClientHandle
	clientDigest, err := DigestOpaqueToken(handle, "client")
	if err != nil {
		handle, clientDigest, err = NewOpaqueToken(s.deps.Random, "client")
		if err != nil {
			return BrowserSession{}, s.fail(ctx, login, UnitSignInOverloaded, ErrIdentityUnavailable)
		}
	}
	linkID, err := setupUUID(s.deps.Random)
	if err != nil {
		return BrowserSession{}, s.fail(ctx, login, UnitSignInOverloaded, ErrIdentityUnavailable)
	}
	event := s.unitEvent(login, UnitSignInSuccess)
	event.StayID = &unit.Stay.ID
	result, err := s.completion.Committer.CompleteUnit(ctx, UnitCompletion{
		AttemptID: login.attempt.ID, ContextBinding: req.ContextBinding, AccountID: unit.Account.ID,
		CredentialVersion: unit.Account.CredentialVersion, StayID: unit.Stay.ID,
		DeviceLinkID: domain.DeviceLinkID(linkID), ClientDigest: clientDigest, DeviceLabel: strings.TrimSpace(req.DeviceLabel),
		Session: grant, Event: event,
	})
	if errors.Is(err, domain.ErrCredentialMismatch) || errors.Is(err, domain.ErrStayMismatch) || errors.Is(err, ErrUnitVacant) {
		return BrowserSession{}, s.fail(ctx, login, UnitSignInDenied, ErrInvalidCredentials)
	}
	if err != nil {
		return BrowserSession{}, s.fail(ctx, login, UnitSignInOverloaded, ErrIdentityUnavailable)
	}
	view.ClientHandle, view.Unit = handle, result
	return view, nil
}
