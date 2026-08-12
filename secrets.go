package taskqueue

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
)

// SecretsManager handles encryption and decryption of sensitive data
type SecretsManager struct {
	encryptionKey []byte
}

// NewSecretsManager creates a new secrets manager with the given encryption key
func NewSecretsManager(key string) *SecretsManager {
	// Ensure key is 32 bytes for AES-256
	keyBytes := []byte(key)
	if len(keyBytes) < 32 {
		// Pad with zeros if too short
		padded := make([]byte, 32)
		copy(padded, keyBytes)
		keyBytes = padded
	} else if len(keyBytes) > 32 {
		// Truncate if too long
		keyBytes = keyBytes[:32]
	}
	
	return &SecretsManager{
		encryptionKey: keyBytes,
	}
}

// NewSecretsManagerFromEnv creates a secrets manager using SECRETS_KEY env var
func NewSecretsManagerFromEnv() (*SecretsManager, error) {
	key := os.Getenv("SECRETS_KEY")
	if key == "" {
		return nil, errors.New("SECRETS_KEY environment variable not set")
	}
	return NewSecretsManager(key), nil
}

// Encrypt encrypts plaintext using AES-256-GCM
func (sm *SecretsManager) Encrypt(plaintext string) (string, error) {
	block, err := aes.NewCipher(sm.encryptionKey)
	if err != nil {
		return "", fmt.Errorf("failed to create cipher: %w", err)
	}

	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return "", fmt.Errorf("failed to create GCM: %w", err)
	}

	nonce := make([]byte, gcm.NonceSize())
	if _, err = io.ReadFull(rand.Reader, nonce); err != nil {
		return "", fmt.Errorf("failed to generate nonce: %w", err)
	}

	ciphertext := gcm.Seal(nonce, nonce, []byte(plaintext), nil)
	return base64.StdEncoding.EncodeToString(ciphertext), nil
}

// Decrypt decrypts ciphertext using AES-256-GCM
func (sm *SecretsManager) Decrypt(ciphertext string) (string, error) {
	data, err := base64.StdEncoding.DecodeString(ciphertext)
	if err != nil {
		return "", fmt.Errorf("failed to decode base64: %w", err)
	}

	block, err := aes.NewCipher(sm.encryptionKey)
	if err != nil {
		return "", fmt.Errorf("failed to create cipher: %w", err)
	}

	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return "", fmt.Errorf("failed to create GCM: %w", err)
	}

	nonceSize := gcm.NonceSize()
	if len(data) < nonceSize {
		return "", errors.New("ciphertext too short")
	}

	nonce, ciphertextData := data[:nonceSize], data[nonceSize:]
	plaintext, err := gcm.Open(nil, nonce, ciphertextData, nil)
	if err != nil {
		return "", fmt.Errorf("failed to decrypt: %w", err)
	}

	return string(plaintext), nil
}

// IsSecret checks if a key name suggests it should be treated as a secret
func IsSecret(key string) bool {
	secretKeywords := []string{
		"secret", "password", "token", "key", "api_key", "private",
		"credential", "auth", "session", "csrf", "jwt", "oauth",
	}
	
	lowerKey := lower(key)
	for _, keyword := range secretKeywords {
		if contains(lowerKey, keyword) {
			return true
		}
	}
	return false
}

// DecryptSecretsMap decrypts all values in a map[string]string that are encrypted
// Returns a new map with decrypted values, leaving non-encrypted values as-is
func DecryptSecretsMap(input map[string]string) (map[string]string, error) {
	sm, err := NewSecretsManagerFromEnv()
	if err != nil {
		// If secrets key is not set, return the map as-is (backward compatibility)
		return input, nil
	}

	result := make(map[string]string)
	for k, v := range input {
		// Try to decrypt - if it fails, assume it's not encrypted
		decrypted, err := sm.Decrypt(v)
		if err != nil {
			// Not encrypted or invalid, use original value
			result[k] = v
		} else {
			result[k] = decrypted
		}
	}
	return result, nil
}

// EncryptSecretsMap encrypts all values in a map[string]string that match secret patterns
// Returns a new map with encrypted values for secrets, plain values for non-secrets
func EncryptSecretsMap(input map[string]string) (map[string]string, error) {
	sm, err := NewSecretsManagerFromEnv()
	if err != nil {
		// If secrets key is not set, return the map as-is
		return input, nil
	}

	result := make(map[string]string)
	for k, v := range input {
		if IsSecret(k) {
			encrypted, err := sm.Encrypt(v)
			if err != nil {
				return nil, fmt.Errorf("failed to encrypt %s: %w", k, err)
			}
			result[k] = encrypted
		} else {
			result[k] = v
		}
	}
	return result, nil
}

// Helper functions for string operations
func lower(s string) string {
	// Simple lowercase implementation
	result := make([]byte, len(s))
	for i := 0; i < len(s); i++ {
		c := s[i]
		if c >= 'A' && c <= 'Z' {
			result[i] = c + 32
		} else {
			result[i] = c
		}
	}
	return string(result)
}

func contains(s, substr string) bool {
	return len(s) >= len(substr) && (s == substr || len(s) > len(substr) && findSubstring(s, substr))
}

func findSubstring(s, substr string) bool {
	for i := 0; i <= len(s)-len(substr); i++ {
		match := true
		for j := 0; j < len(substr); j++ {
			if s[i+j] != substr[j] {
				match = false
				break
			}
		}
		if match {
			return true
		}
	}
	return false
}
