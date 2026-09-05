package taskqueue

import (
	"strings"
	"testing"
)

func TestPostgresHostPortIsNeverLocalhost(t *testing.T) {
	t.Setenv("SC_POSTGRES_HOST", "")
	t.Setenv("SC_POSTGRES_CONTAINER", "")

	got := postgresHostPort()
	if strings.Contains(got, "localhost") || strings.Contains(got, "127.0.0.1") {
		t.Fatalf("postgresHostPort() = %q; must not be loopback (unreachable from inside a container)", got)
	}
	if got != "riftcloud-postgres-1:5432" {
		t.Fatalf("postgresHostPort() = %q; want riftcloud-postgres-1:5432", got)
	}
}

func TestPostgresHostPortOverrides(t *testing.T) {
	t.Setenv("SC_POSTGRES_HOST", "db.internal:6432")
	if got := postgresHostPort(); got != "db.internal:6432" {
		t.Fatalf("postgresHostPort() = %q; want db.internal:6432", got)
	}

	t.Setenv("SC_POSTGRES_HOST", "")
	t.Setenv("SC_POSTGRES_CONTAINER", "pg-primary")
	if got := postgresHostPort(); got != "pg-primary:5432" {
		t.Fatalf("postgresHostPort() = %q; want pg-primary:5432", got)
	}
}

func TestPostgresNetworkDefault(t *testing.T) {
	t.Setenv("SC_POSTGRES_NETWORK", "")
	if got := postgresNetwork(); got != "riftcloud_default" {
		t.Fatalf("postgresNetwork() = %q; want riftcloud_default", got)
	}
	t.Setenv("SC_POSTGRES_NETWORK", "custom_net")
	if got := postgresNetwork(); got != "custom_net" {
		t.Fatalf("postgresNetwork() = %q; want custom_net", got)
	}
}

func TestFrameworkContainerPort(t *testing.T) {
	cases := map[FrameworkType]int{
		FrameworkGo:            8080,
		FrameworkRust:          8080,
		FrameworkSpringBoot:    8080,
		FrameworkDjango:        8000,
		FrameworkFastAPI:       8000,
		FrameworkPython:        8000,
		FrameworkLaravel:       9000,
		FrameworkTanStackStart: 3000,
		FrameworkNuxt:          3000,
		FrameworkNextSSR:       3000,
		FrameworkNestJS:        3000,
		FrameworkUnknown:       3000,
	}
	for fw, want := range cases {
		if got := frameworkContainerPort(fw); got != want {
			t.Errorf("frameworkContainerPort(%s) = %d; want %d", fw, got, want)
		}
	}
}

// A TanStack Start container listens on 3000, so publishing it against 8080
// (the previous hardcoded value) is what produced 502s on healthy containers.
func TestFrameworkContainerPortNotHardcoded8080(t *testing.T) {
	for _, fw := range []FrameworkType{FrameworkTanStackStart, FrameworkNuxt, FrameworkNextSSR} {
		if got := frameworkContainerPort(fw); got == 8080 {
			t.Errorf("frameworkContainerPort(%s) = 8080; Node/SSR servers do not listen there", fw)
		}
	}
}

func TestUniqueImageTagIsPerProjectAndBuild(t *testing.T) {
	a := uniqueImageTag("starehe-api", 101)
	b := uniqueImageTag("rose-by-faridah", 101)
	c := uniqueImageTag("starehe-api", 102)

	for _, tag := range []string{a, b, c} {
		if strings.Contains(tag, "riftcloud-build") {
			t.Fatalf("tag %q must not reuse the shared riftcloud-build tag", tag)
		}
	}
	if a == b {
		t.Errorf("different projects produced the same tag %q", a)
	}
	if a == c {
		t.Errorf("different builds produced the same tag %q", a)
	}
	if want := "savannah-starehe-api:101"; a != want {
		t.Errorf("uniqueImageTag = %q; want %q", a, want)
	}
}

func TestUniqueImageTagSanitizesInput(t *testing.T) {
	got := uniqueImageTag("My_App/Name With Spaces!", 7)
	if strings.ContainsAny(got[:strings.LastIndex(got, ":")], " /!") {
		t.Fatalf("uniqueImageTag produced an invalid docker tag: %q", got)
	}
	if got := uniqueImageTag("", 7); got != "savannah-app:7" {
		t.Errorf("uniqueImageTag(\"\") = %q; want savannah-app:7", got)
	}
}

func TestSanitizeImageTagPartTruncates(t *testing.T) {
	long := strings.Repeat("a", 100)
	if got := sanitizeImageTagPart(long); len(got) != 40 {
		t.Fatalf("sanitizeImageTagPart length = %d; want 40", len(got))
	}
}
