package application

import "context"

type Media struct {
	ContentType string
	Content     []byte
}
type MediaReader interface {
	ReadPublicMedia(context.Context, string, string) (Media, error)
}
