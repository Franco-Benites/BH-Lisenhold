package admin

import (
	"bytes"
	"context"
	"io"
	"mime/multipart"
	"net/http/httptest"
	"testing"
)

type uploadStub struct{}

func (uploadStub) StorePhoto(_ context.Context, unit, property string, _ io.Reader) (string, error) {
	return "", nil
}

func TestPhotoUploadRejectsUnrecognizedKind(t *testing.T) {
	var b bytes.Buffer
	w := multipart.NewWriter(&b)
	_ = w.WriteField("kind", "video")
	p, _ := w.CreateFormFile("file", "x")
	_, _ = p.Write([]byte("x"))
	_ = w.Close()
	req := httptest.NewRequest("POST", "/", &b)
	req.Header.Set("Content-Type", w.FormDataContentType())
	out := httptest.NewRecorder()
	NewPhotoUploadHandler(uploadStub{}).ServeHTTP(out, req)
	if out.Code != 415 {
		t.Fatalf("status %d", out.Code)
	}
}
