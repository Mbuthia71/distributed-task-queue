package taskqueue

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strings"
)

// Service represents a single deployable service within a monorepo.
// Port is left as 0 until Phase 4 allocation.
type Service struct {
	Name     string            `json:"name"`
	Path     string            `json:"path"`     // Relative path from repo root
	Framework FrameworkType     `json:"framework"`
	Port     int               `json:"port"`     // 0 = unallocated
	EnvVars  map[string]string `json:"env_vars"`
}

// MonorepoDeployment tracks a monorepo deployment with multiple services.
type MonorepoDeployment struct {
	ID        string    `json:"id"`
	OrgID     string    `json:"org_id"`
	Repo      string    `json:"repo"`
	Branch    string    `json:"branch"`
	RootPath  string    `json:"root_path"`  // Repo root on disk
	Services  []Service `json:"services"`   // JSONB in DB
	Status    string    `json:"status"`
	CreatedAt string    `json:"created_at"`
	UpdatedAt string    `json:"updated_at"`
}

// DetectMonorepo scans a repository directory to detect multiple deployable services.
// It uses Dockerfile presence as the primary service root indicator, with fallback
// to framework-specific markers (go.mod, package.json, etc.).
// Handles nested cases like Go services with embedded frontend directories.
func DetectMonorepo(repoDir string) ([]Service, error) {
	var services []Service

	// Walk the repo looking for service roots
	err := filepath.Walk(repoDir, func(path string, info os.FileInfo, err error) error {
		if err != nil {
			return nil // Skip unreadable files
		}
		if !info.IsDir() {
			return nil
		}

		// Skip hidden directories and common non-service dirs
		base := filepath.Base(path)
		if strings.HasPrefix(base, ".") || base == "node_modules" || base == "vendor" || base == "target" || base == "build" || base == "dist" {
			return filepath.SkipDir
		}

		// Check for Dockerfile (primary service root indicator)
		dockerfilePath := filepath.Join(path, "Dockerfile")
		if _, err := os.Stat(dockerfilePath); err == nil {
			relPath, _ := filepath.Rel(repoDir, path)
			if relPath == "." {
				relPath = ""
			}

			// Detect framework for this service
			fw := detectProjectType(path)

			// Derive service name from path
			name := strings.ToLower(strings.ReplaceAll(filepath.Base(path), "_", "-"))
			if name == "" || name == "." {
				parts := strings.Split(filepath.Base(repoDir), "/")
				name = strings.ToLower(strings.ReplaceAll(parts[len(parts)-1], "_", "-"))
			}

			services = append(services, Service{
				Name:     name,
				Path:     relPath,
				Framework: fw,
				Port:     0, // Allocated in Phase 4
				EnvVars:  make(map[string]string),
			})

			// Don't descend into this service's subdirectories
			return filepath.SkipDir
		}

		return nil
	})

	if err != nil {
		return nil, fmt.Errorf("walk repo: %w", err)
	}

	// If no Dockerfiles found, fall back to framework markers
	if len(services) == 0 {
		services = detectByFrameworkMarkers(repoDir)
	}

	return services, nil
}

// detectByFrameworkMarkers finds services based on framework-specific files
// when no Dockerfiles are present (e.g., pure Node workspaces).
func detectByFrameworkMarkers(repoDir string) []Service {
	var services []Service

	markers := map[string]FrameworkType{
		"go.mod":         FrameworkGo,
		"package.json":   FrameworkVite, // Will be refined by detectProjectType
		"requirements.txt": FrameworkPython,
		"pyproject.toml": FrameworkPython,
		"pom.xml":        FrameworkSpringBoot,
		"build.gradle":   FrameworkSpringBoot,
		"Cargo.toml":     FrameworkRust,
		"composer.json":  FrameworkLaravel,
	}

	for marker, fw := range markers {
		markerPath := filepath.Join(repoDir, marker)
		if _, err := os.Stat(markerPath); err == nil {
			// Root-level marker = single service
			parts := strings.Split(filepath.Base(repoDir), "/")
			name := strings.ToLower(strings.ReplaceAll(parts[len(parts)-1], "_", "-"))
			services = append(services, Service{
				Name:     name,
				Path:     "",
				Framework: fw,
				Port:     0,
				EnvVars:  make(map[string]string),
			})
			break // Only one root-level service
		}
	}

	return services
}

// IsMonorepo returns true if the directory contains multiple deployable services.
func IsMonorepo(repoDir string) (bool, error) {
	services, err := DetectMonorepo(repoDir)
	if err != nil {
		return false, err
	}
	return len(services) > 1, nil
}

// ServicesToJSONB converts []Service to JSONB string for database storage.
func ServicesToJSONB(services []Service) (string, error) {
	data, err := json.Marshal(services)
	if err != nil {
		return "", err
	}
	return string(data), nil
}

// JSONBToServices converts JSONB string from database to []Service.
func JSONBToServices(jsonb string) ([]Service, error) {
	if jsonb == "" {
		return []Service{}, nil
	}
	var services []Service
	err := json.Unmarshal([]byte(jsonb), &services)
	return services, err
}
