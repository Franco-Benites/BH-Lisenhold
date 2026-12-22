package main

import (
	"errors"
	"net/netip"
	"net/url"
	"os"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"time"
	_ "time/tzdata" // Keep the portfolio calendar available on minimal hosts.
)

// The composition root reads the environment once. All consumers share the
// same clock, validated settings and password work budget.
var processConfig = newProcessConfig(os.Getenv, time.Now)

func newProcessConfig(getenv func(string) string, now func() time.Time) func() (*identityConfig, error) {
	return sync.OnceValues(func() (*identityConfig, error) {
		return loadIdentityConfig(getenv, now)
	})
}

type serverConfig struct {
	origin         *url.URL
	trustedProxies []netip.Prefix
	now            func() time.Time
	calendar       *time.Location
}

// Today reads the injected clock at confirmation, including across midnight.
func (c serverConfig) Today() time.Time {
	local := c.now().In(c.calendar)
	return time.Date(local.Year(), local.Month(), local.Day(), 0, 0, 0, 0, c.calendar)
}

// Report only the setting name. Values may contain private deployment data.
func invalidSetting(name string) error {
	return errors.New("missing or invalid server setting: " + name)
}

var hostLabel = regexp.MustCompile(`^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$`)
var numericLabel = regexp.MustCompile(`^([0-9]+|0x[0-9a-f]*)$`)

// Compare the same HTTPS origin the browser sends. Reject legacy numeric
// host spellings instead of allowing browsers to reinterpret them as IPv4.
func trustedOrigin(raw string) (*url.URL, error) {
	u, err := url.Parse(raw)
	if err != nil || u.Scheme != "https" || u.Host == "" || raw != "https://"+u.Host || strings.HasSuffix(u.Host, ":") {
		return nil, invalidSetting("APP_ORIGIN")
	}
	host := strings.ToLower(u.Hostname())
	if ip, err := netip.ParseAddr(host); err == nil {
		if ip.Zone() != "" || ip.Is4In6() || ip.Is6() != strings.HasPrefix(u.Host, "[") {
			return nil, invalidSetting("APP_ORIGIN")
		}
		if ip.Is6() {
			host = "[" + ip.String() + "]"
		}
	} else {
		lastLabel := host[strings.LastIndexByte(host, '.')+1:]
		if len(host) > 253 || strings.HasPrefix(u.Host, "[") || numericLabel.MatchString(lastLabel) {
			return nil, invalidSetting("APP_ORIGIN")
		}
		for _, label := range strings.Split(host, ".") {
			if !hostLabel.MatchString(label) {
				return nil, invalidSetting("APP_ORIGIN")
			}
		}
	}
	if port := u.Port(); port != "" {
		n, err := strconv.ParseUint(port, 10, 16)
		if err != nil || n == 0 {
			return nil, invalidSetting("APP_ORIGIN")
		}
		if n != 443 {
			host += ":" + strconv.FormatUint(n, 10)
		}
	}
	u.Host = host
	return u, nil
}

func loadServerConfig(getenv func(string) string, now func() time.Time) (serverConfig, error) {
	if getenv == nil || now == nil {
		return serverConfig{}, errors.New("server requires settings and a clock")
	}
	origin, err := trustedOrigin(getenv("APP_ORIGIN"))
	if err != nil {
		return serverConfig{}, err
	}
	if getenv("PORTFOLIO_TIME_ZONE") != "America/Lima" {
		return serverConfig{}, invalidSetting("PORTFOLIO_TIME_ZONE")
	}
	calendar, err := time.LoadLocation("America/Lima")
	if err != nil {
		return serverConfig{}, err
	}
	cfg := serverConfig{origin: origin, now: now, calendar: calendar}
	if raw := getenv("TRUSTED_PROXY_CIDRS"); raw != "" {
		for _, value := range strings.Split(raw, ",") {
			prefix, err := netip.ParsePrefix(strings.TrimSpace(value))
			if err != nil || prefix.Bits() == 0 || prefix != prefix.Masked() {
				return serverConfig{}, invalidSetting("TRUSTED_PROXY_CIDRS")
			}
			cfg.trustedProxies = append(cfg.trustedProxies, prefix)
		}
	}
	return cfg, nil
}
