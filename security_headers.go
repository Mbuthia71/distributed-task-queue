package taskqueue

import (
	"net/http"
	"strings"
)

// SecurityHeadersConfig holds configuration for security headers
type SecurityHeadersConfig struct {
	EnableCSP           bool
	CSPPolicy           string
	EnableHSTS          bool
	HSTSDuration        int
	HSTSIncludeSubdomains bool
	HSTSPreload         bool
	EnableXFrameOptions bool
	XFrameOptions       string
	EnableXContentTypeOptions bool
	EnableReferrerPolicy bool
	ReferrerPolicy      string
	EnablePermissionsPolicy bool
	PermissionsPolicy   string
	EnableStrictTransportSecurity bool
	EnableContentSecurityPolicy bool
}

// DefaultSecurityHeadersConfig returns secure default configuration
func DefaultSecurityHeadersConfig() *SecurityHeadersConfig {
	return &SecurityHeadersConfig{
		EnableCSP:           true,
		CSPPolicy:           "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' data:; connect-src 'self' https:; frame-ancestors 'none';",
		EnableHSTS:          true,
		HSTSDuration:        31536000, // 1 year
		HSTSIncludeSubdomains: true,
		HSTSPreload:         true,
		EnableXFrameOptions: true,
		XFrameOptions:       "DENY",
		EnableXContentTypeOptions: true,
		EnableReferrerPolicy: true,
		ReferrerPolicy:      "strict-origin-when-cross-origin",
		EnablePermissionsPolicy: true,
		PermissionsPolicy:   "geolocation=(), microphone=(), camera=(), payment=(), usb=(), magnetometer=(), gyroscope=()",
	}
}

// SecurityHeadersMiddleware adds security headers to responses
type SecurityHeadersMiddleware struct {
	config *SecurityHeadersConfig
}

// NewSecurityHeadersMiddleware creates a new security headers middleware
func NewSecurityHeadersMiddleware(config *SecurityHeadersConfig) *SecurityHeadersMiddleware {
	if config == nil {
		config = DefaultSecurityHeadersConfig()
	}
	return &SecurityHeadersMiddleware{config: config}
}

// Middleware returns the security headers middleware function
func (s *SecurityHeadersMiddleware) Middleware(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Content Security Policy
		if s.config.EnableCSP && s.config.CSPPolicy != "" {
			w.Header().Set("Content-Security-Policy", s.config.CSPPolicy)
		}

		// HTTP Strict Transport Security (HSTS)
		if s.config.EnableHSTS && r.URL.Scheme == "https" {
			hstsValue := "max-age=" + string(rune(s.config.HSTSDuration))
			if s.config.HSTSIncludeSubdomains {
				hstsValue += "; includeSubDomains"
			}
			if s.config.HSTSPreload {
				hstsValue += "; preload"
			}
			w.Header().Set("Strict-Transport-Security", hstsValue)
		}

		// X-Frame-Options
		if s.config.EnableXFrameOptions && s.config.XFrameOptions != "" {
			w.Header().Set("X-Frame-Options", s.config.XFrameOptions)
		}

		// X-Content-Type-Options
		if s.config.EnableXContentTypeOptions {
			w.Header().Set("X-Content-Type-Options", "nosniff")
		}

		// Referrer Policy
		if s.config.EnableReferrerPolicy && s.config.ReferrerPolicy != "" {
			w.Header().Set("Referrer-Policy", s.config.ReferrerPolicy)
		}

		// Permissions Policy (formerly Feature-Policy)
		if s.config.EnablePermissionsPolicy && s.config.PermissionsPolicy != "" {
			w.Header().Set("Permissions-Policy", s.config.PermissionsPolicy)
		}

		// X-XSS-Protection (legacy but still useful)
		w.Header().Set("X-XSS-Protection", "1; mode=block")

		// Remove server information
		w.Header().Set("Server", "")

		// Prevent caching of sensitive data
		if strings.HasPrefix(r.URL.Path, "/auth") || strings.HasPrefix(r.URL.Path, "/api") {
			w.Header().Set("Cache-Control", "no-store, no-cache, must-revalidate, private")
			w.Header().Set("Pragma", "no-cache")
			w.Header().Set("Expires", "0")
		}

		next(w, r)
	}
}

// CSPBuilder helps build Content Security Policy strings
type CSPBuilder struct {
	directives map[string]string
}

// NewCSPBuilder creates a new CSP builder
func NewCSPBuilder() *CSPBuilder {
	return &CSPBuilder{
		directives: make(map[string]string),
	}
}

// AddDirective adds a CSP directive
func (b *CSPBuilder) AddDirective(directive, value string) *CSPBuilder {
	b.directives[directive] = value
	return b
}

// DefaultSrc sets the default-src directive
func (b *CSPBuilder) DefaultSrc(value string) *CSPBuilder {
	return b.AddDirective("default-src", value)
}

// ScriptSrc sets the script-src directive
func (b *CSPBuilder) ScriptSrc(value string) *CSPBuilder {
	return b.AddDirective("script-src", value)
}

// StyleSrc sets the style-src directive
func (b *CSPBuilder) StyleSrc(value string) *CSPBuilder {
	return b.AddDirective("style-src", value)
}

// ImgSrc sets the img-src directive
func (b *CSPBuilder) ImgSrc(value string) *CSPBuilder {
	return b.AddDirective("img-src", value)
}

// ConnectSrc sets the connect-src directive
func (b *CSPBuilder) ConnectSrc(value string) *CSPBuilder {
	return b.AddDirective("connect-src", value)
}

// FontSrc sets the font-src directive
func (b *CSPBuilder) FontSrc(value string) *CSPBuilder {
	return b.AddDirective("font-src", value)
}

// FrameAncestors sets the frame-ancestors directive
func (b *CSPBuilder) FrameAncestors(value string) *CSPBuilder {
	return b.AddDirective("frame-ancestors", value)
}

// BaseURI sets the base-uri directive
func (b *CSPBuilder) BaseURI(value string) *CSPBuilder {
	return b.AddDirective("base-uri", value)
}

// FormAction sets the form-action directive
func (b *CSPBuilder) FormAction(value string) *CSPBuilder {
	return b.AddDirective("form-action", value)
}

// Build constructs the final CSP string
func (b *CSPBuilder) Build() string {
	var parts []string
	for directive, value := range b.directives {
		parts = append(parts, directive+" "+value)
	}
	return strings.Join(parts, "; ")
}
