package application

import "errors"

var ErrInvalidSelection = errors.New("invalid selection")
var ErrStalePreview = errors.New("stale preview")
var ErrPhotoRequired = errors.New("photo required")

type Selection struct {
	PropertyFields []string `json:"property_fields"`
	UnitFields     []string `json:"unit_fields"`
	TagIDs         []string `json:"tag_ids"`
	Gallery        []string `json:"gallery"`
}
type Preview struct {
	Listing  Listing  `json:"listing"`
	Token    string   `json:"preview_token"`
	Blockers []string `json:"blockers"`
}
