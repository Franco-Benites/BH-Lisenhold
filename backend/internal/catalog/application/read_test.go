package application

import (
	"context"
	"errors"
	"testing"
)

type fakeReader struct {
	listing Listing
	err     error
}

func (f fakeReader) ReadPublished(context.Context, string) (Listing, error) { return f.listing, f.err }

func TestReadPublishedFailsClosed(t *testing.T) {
	for _, tc := range []struct {
		name   string
		reader fakeReader
		want   error
	}{
		{"missing", fakeReader{err: ErrNotFound}, ErrNotFound},
		{"identity unavailable", fakeReader{err: ErrIdentityUnavailable}, ErrIdentityUnavailable},
		{"unexpected storage error", fakeReader{err: errors.New("database failed")}, ErrIdentityUnavailable},
	} {
		t.Run(tc.name, func(t *testing.T) {
			_, err := ReadPublished(context.Background(), tc.reader, "id")
			if !errors.Is(err, tc.want) {
				t.Fatalf("got %v", err)
			}
		})
	}
}

func TestReadPublishedPreservesApprovedProjection(t *testing.T) {
	want := Listing{PublicID: "public", RentalStatus: "rented", Unit: Unit{Name: "Published"}}
	got, err := ReadPublished(context.Background(), fakeReader{listing: want}, "public")
	if err != nil || got.PublicID != want.PublicID || got.Unit.Name != want.Unit.Name || got.RentalStatus != want.RentalStatus {
		t.Fatalf("got %+v, %v", got, err)
	}
}
