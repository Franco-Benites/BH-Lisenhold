package postgres

import (
	"bytes"
	"image"
	"image/color"
	"image/png"
	"testing"
)

func TestCatalogPhotoValidation(t *testing.T) {
	var input bytes.Buffer
	img := image.NewRGBA(image.Rect(0, 0, 2, 2))
	img.Set(0, 0, color.White)
	if err := png.Encode(&input, img); err != nil {
		t.Fatal(err)
	}
	body, kind, err := sanitizeCatalogPhoto(input.Bytes())
	if err != nil || kind != "image/png" || len(body) == 0 {
		t.Fatalf("valid photo: %q %v", kind, err)
	}
	if _, _, err = sanitizeCatalogPhoto([]byte("not an image")); err == nil {
		t.Fatal("accepted invalid photo")
	}
}
