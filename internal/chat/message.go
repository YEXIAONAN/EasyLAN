package chat

import (
	"crypto/rand"
	"encoding/hex"
	"strings"
	"unicode"
	"unicode/utf8"
)

const MaxMessageBytes = 128 * 1024

type File struct {
	ID          string `json:"id"`
	Name        string `json:"name"`
	Size        int64  `json:"size"`
	PreviewType string `json:"previewType"`
}

type Device struct {
	ID       string `json:"id"`
	Username string `json:"username"`
	IP       string `json:"ip"`
}

// Reply is optional quote metadata. It is an additive, omitempty protocol
// field so older clients continue to work unchanged.
type Reply struct {
	ID       string `json:"id"`
	Username string `json:"username"`
	Excerpt  string `json:"excerpt"`
}

type Message struct {
	Type      string   `json:"type"`
	ID        string   `json:"id,omitempty"`
	ClientID  string   `json:"clientId,omitempty"`
	Username  string   `json:"username,omitempty"`
	IP        string   `json:"ip,omitempty"`
	Content   string   `json:"content,omitempty"`
	Timestamp int64    `json:"timestamp,omitempty"`
	File      *File    `json:"file,omitempty"`
	ReplyTo   *Reply   `json:"replyTo,omitempty"`
	Devices   []Device `json:"devices,omitempty"`
	Online    int      `json:"online,omitempty"`
}

func NewID() string {
	var bytes [16]byte
	if _, err := rand.Read(bytes[:]); err != nil {
		return ""
	}
	return hex.EncodeToString(bytes[:])
}

func ValidUsername(name string) bool {
	name = strings.TrimSpace(name)
	if !utf8.ValidString(name) || utf8.RuneCountInString(name) == 0 || utf8.RuneCountInString(name) > 32 {
		return false
	}
	for _, r := range name {
		if unicode.IsControl(r) {
			return false
		}
	}
	return true
}

// sanitizeReply bounds client-supplied quote metadata. Invalid references are
// dropped without rejecting the message body they belong to.
func sanitizeReply(reply *Reply) *Reply {
	if reply == nil {
		return nil
	}
	id := strings.TrimSpace(reply.ID)
	username := strings.TrimSpace(reply.Username)
	excerpt := strings.TrimSpace(reply.Excerpt)
	if id == "" || len(id) > 64 || !ValidUsername(username) {
		return nil
	}
	excerpt = strings.Map(func(r rune) rune {
		if unicode.IsControl(r) {
			return ' '
		}
		return r
	}, excerpt)
	excerpt = strings.TrimSpace(excerpt)
	if excerpt == "" {
		excerpt = username
	}
	runes := []rune(excerpt)
	if len(runes) > 200 {
		excerpt = string(runes[:200]) + "…"
	}
	return &Reply{ID: id, Username: username, Excerpt: excerpt}
}
