package taskqueue

// SavannahConfig represents the savannah.yaml configuration file
// that allows developers to override default build settings.
type SavannahConfig struct {
	Build BuildConfig `yaml:"build"`
}

// BuildConfig contains build-related configuration
type BuildConfig struct {
	Builder      string `yaml:"builder"`      // "nixpacks", "dockerfile", "buildpacks"
	RootDir      string `yaml:"rootDir"`      // Root directory of the project
	BuildCommand string `yaml:"buildCommand"` // Custom build command
}

// DefaultSavannahConfig returns the default configuration
func DefaultSavannahConfig() *SavannahConfig {
	return &SavannahConfig{
		Build: BuildConfig{
			Builder:      "nixpacks",
			RootDir:      ".",
			BuildCommand: "",
		},
	}
}
