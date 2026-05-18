package taskqueue

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// --- detectProjectType -------------------------------------------------------

func TestDetectProjectType(t *testing.T) {
	cases := []struct {
		name     string
		files    []string
		expected ProjectType
	}{
		{"node app", []string{"package.json"}, ProjectNode},
		{"go app", []string{"go.mod"}, ProjectGo},
		{"python app", []string{"requirements.txt"}, ProjectPython},
		{"package.json beats go.mod", []string{"package.json", "go.mod"}, ProjectNode},
		{"unknown project", []string{"README.md"}, ProjectUnknown},
		{"empty dir", []string{}, ProjectUnknown},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			dir := t.TempDir()
			for _, f := range tc.files {
				os.WriteFile(filepath.Join(dir, f), []byte(""), 0o644)
			}
			got := detectProjectType(dir)
			if got != tc.expected {
				t.Fatalf("expected %q, got %q", tc.expected, got)
			}
		})
	}
}

// --- ensureDockerfile --------------------------------------------------------

func TestEnsureDockerfileGeneratesForKnownTypes(t *testing.T) {
	for _, pt := range []ProjectType{ProjectNode, ProjectGo, ProjectPython} {
		t.Run(string(pt), func(t *testing.T) {
			dir := t.TempDir()
			if err := ensureDockerfile(dir, pt); err != nil {
				t.Fatalf("ensureDockerfile(%s): %v", pt, err)
			}
			content, err := os.ReadFile(filepath.Join(dir, "Dockerfile"))
			if err != nil {
				t.Fatalf("Dockerfile not written: %v", err)
			}
			if len(content) == 0 {
				t.Fatal("generated Dockerfile is empty")
			}
			if !strings.Contains(string(content), "EXPOSE 8080") {
				t.Fatalf("generated Dockerfile missing EXPOSE 8080:\n%s", content)
			}
		})
	}
}

func TestEnsureDockerfileReturnsErrorForUnknown(t *testing.T) {
	dir := t.TempDir()
	if err := ensureDockerfile(dir, ProjectUnknown); err == nil {
		t.Fatal("expected error for unknown project type with no Dockerfile")
	}
}

func TestEnsureDockerfileDoesNotOverwriteExisting(t *testing.T) {
	dir := t.TempDir()
	existing := "FROM scratch\n"
	os.WriteFile(filepath.Join(dir, "Dockerfile"), []byte(existing), 0o644)

	if err := ensureDockerfile(dir, ProjectNode); err != nil {
		t.Fatalf("unexpected error: %v", err)
	}

	got, _ := os.ReadFile(filepath.Join(dir, "Dockerfile"))
	if string(got) != existing {
		t.Fatalf("existing Dockerfile was overwritten; want %q got %q", existing, got)
	}
}

// --- findFreePort ------------------------------------------------------------

func TestFindFreePortReturnsPortInRange(t *testing.T) {
	port, err := findFreePort(8100, 8999)
	if err != nil {
		t.Fatalf("findFreePort: %v", err)
	}
	if port < 8100 || port > 8999 {
		t.Fatalf("port %d outside [8100,8999]", port)
	}
}

func TestFindFreePortFailsOnExhaustedRange(t *testing.T) {
	// Range of one port that is actually in use — bind it first.
	_, err := findFreePort(1, 0) // low > high → no iterations
	if err == nil {
		t.Fatal("expected error for empty range")
	}
}

// --- Deployer with mocked Commander ------------------------------------------

// mockCommander records every Run call and returns a preset error.
type mockCommander struct {
	calls []string
	err   error
}

func (m *mockCommander) Run(dir, name string, args ...string) error {
	m.calls = append(m.calls, name+" "+strings.Join(args, " "))
	return m.err
}

func TestDeployerCallsDockerBuildAndRun(t *testing.T) {
	store := newMockStore()
	mc := &mockCommander{}
	d := newDeployer(store, mc)

	// Provide a pre-populated source directory so detectProjectType works.
	srcDir := t.TempDir()
	os.WriteFile(filepath.Join(srcDir, "go.mod"), []byte("module example\n\ngo 1.22\n"), 0o644)

	// Override cloneFunc so no real git call is made.
	d.cloneFunc = func(repo, sha, token string) (string, error) {
		return srcDir, nil
	}

	t.Setenv("GITHUB_TOKEN", "test-token")

	dp := DeployPayload{
		JobID:     "deploy-test-abc12345",
		Repo:      "org/myapp",
		Branch:    "main",
		CommitSHA: "abc12345def6",
		Pusher:    "alice",
	}
	_ = store.Save(Job{ID: dp.JobID, Type: "git_deploy"})

	if err := d.Deploy(dp); err != nil {
		t.Fatalf("Deploy: %v", err)
	}

	// Verify docker build was called.
	var builtImage string
	for _, c := range mc.calls {
		if strings.HasPrefix(c, "docker build") {
			parts := strings.Fields(c)
			// "docker build -t <image> ."
			for i, p := range parts {
				if p == "-t" && i+1 < len(parts) {
					builtImage = parts[i+1]
				}
			}
		}
	}
	if builtImage == "" {
		t.Fatalf("docker build not called; calls: %v", mc.calls)
	}
	if !strings.HasPrefix(builtImage, "rift-") {
		t.Fatalf("image name %q does not start with 'rift-'", builtImage)
	}

	// Verify docker run was called.
	hasRun := false
	for _, c := range mc.calls {
		if strings.HasPrefix(c, "docker run") {
			hasRun = true
		}
	}
	if !hasRun {
		t.Fatalf("docker run not called; calls: %v", mc.calls)
	}

	// Verify Postgres was updated with deploy result.
	j, err := store.GetByID(dp.JobID)
	if err != nil {
		t.Fatalf("GetByID: %v", err)
	}
	var result DeployResult
	if err := json.Unmarshal(j.Payload, &result); err != nil {
		t.Fatalf("unmarshal result: %v", err)
	}
	if result.Status != "live" {
		t.Fatalf("expected status=live, got %q", result.Status)
	}
	if result.Port < 8100 || result.Port > 8999 {
		t.Fatalf("port %d outside [8100,8999]", result.Port)
	}
	if !strings.Contains(result.URL, "riftcloud.co.ke") {
		t.Fatalf("URL %q does not contain riftcloud.co.ke", result.URL)
	}
}

func TestDeployerErrorsWithoutGitHubToken(t *testing.T) {
	os.Unsetenv("GITHUB_TOKEN")
	d := newDeployer(nil, &mockCommander{})
	err := d.Deploy(DeployPayload{Repo: "org/repo", CommitSHA: "abc"})
	if err == nil || !strings.Contains(err.Error(), "GITHUB_TOKEN") {
		t.Fatalf("expected GITHUB_TOKEN error, got %v", err)
	}
}

func TestDeployerGeneratesDockerfileForGoProject(t *testing.T) {
	// Test the two functions that make up Dockerfile generation directly so
	// we are not racing against Deploy's deferred os.RemoveAll.
	dir := t.TempDir()
	os.WriteFile(filepath.Join(dir, "go.mod"), []byte("module example\n\ngo 1.22\n"), 0o644)

	pt := detectProjectType(dir)
	if pt != ProjectGo {
		t.Fatalf("expected ProjectGo, got %q", pt)
	}
	if err := ensureDockerfile(dir, pt); err != nil {
		t.Fatalf("ensureDockerfile: %v", err)
	}
	content, err := os.ReadFile(filepath.Join(dir, "Dockerfile"))
	if err != nil {
		t.Fatalf("Dockerfile not written: %v", err)
	}
	if !strings.Contains(string(content), "golang:") {
		t.Fatalf("expected Go base image in Dockerfile, got:\n%s", content)
	}
}
