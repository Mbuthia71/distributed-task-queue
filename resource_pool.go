package taskqueue

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"time"
)

// ResourceType defines the type of shared resource.
type ResourceType string

const (
	ResourceTypePostgres ResourceType = "postgres"
	ResourceTypeRedis   ResourceType = "redis"
)

// SharedResource represents a pooled database or cache instance.
type SharedResource struct {
	ID           string            `json:"id"`
	OrgID        string            `json:"org_id"`
	Type         ResourceType      `json:"type"`
	Host         string            `json:"host"`
	Port         int               `json:"port"`
	Database     string            `json:"database"`     // For Postgres
	Username     string            `json:"username"`
	Password     string            `json:"password"`     // Scoped credential
	Credentials  map[string]string `json:"credentials"`  // Additional scoped credentials
	AllocatedAt  time.Time         `json:"allocated_at"`
	ExpiresAt    time.Time         `json:"expires_at"`
	LastUsedAt   time.Time         `json:"last_used_at"`
}

// ResourcePool manages shared resources with credential scoping and GC.
type ResourcePool struct {
	store TenantStore
}

func NewResourcePool(store TenantStore) *ResourcePool {
	return &ResourcePool{store: store}
}

// AllocatePostgres allocates a shared Postgres instance with scoped credentials.
func (rp *ResourcePool) AllocatePostgres(orgID, deploymentID string) (*SharedResource, error) {
	// Generate scoped credentials
	username := fmt.Sprintf("org_%s", orgID[:8])
	password, err := generateRandomPassword(32)
	if err != nil {
		return nil, fmt.Errorf("generate password: %w", err)
	}
	database := fmt.Sprintf("org_%s", orgID[:8])

	resource := &SharedResource{
		ID:          GenerateID(),
		OrgID:       orgID,
		Type:        ResourceTypePostgres,
		Host:        "postgres", // Internal Docker network
		Port:        5432,
		Database:    database,
		Username:    username,
		Password:    password,
		Credentials: map[string]string{"deployment_id": deploymentID},
		AllocatedAt: time.Now(),
		ExpiresAt:   time.Now().Add(24 * time.Hour), // 24h TTL
		LastUsedAt:  time.Now(),
	}

	pg, ok := rp.store.(*PostgresStore)
	if !ok {
		return nil, fmt.Errorf("postgres store required")
	}

	if err := pg.CreateSharedResource(context.Background(), *resource); err != nil {
		return nil, err
	}

	return resource, nil
}

// AllocateRedis allocates a shared Redis instance with scoped credentials.
func (rp *ResourcePool) AllocateRedis(orgID, deploymentID string) (*SharedResource, error) {
	password, err := generateRandomPassword(32)
	if err != nil {
		return nil, fmt.Errorf("generate password: %w", err)
	}

	resource := &SharedResource{
		ID:          GenerateID(),
		OrgID:       orgID,
		Type:        ResourceTypeRedis,
		Host:        "redis", // Internal Docker network
		Port:        6379,
		Username:    "default",
		Password:    password,
		Credentials: map[string]string{"deployment_id": deploymentID},
		AllocatedAt: time.Now(),
		ExpiresAt:   time.Now().Add(24 * time.Hour), // 24h TTL
		LastUsedAt:  time.Now(),
	}

	pg, ok := rp.store.(*PostgresStore)
	if !ok {
		return nil, fmt.Errorf("postgres store required")
	}

	if err := pg.CreateSharedResource(context.Background(), *resource); err != nil {
		return nil, err
	}

	return resource, nil
}

// ReleaseResource releases a shared resource and marks it for GC.
func (rp *ResourcePool) ReleaseResource(resourceID string) error {
	pg, ok := rp.store.(*PostgresStore)
	if !ok {
		return fmt.Errorf("postgres store required")
	}
	return pg.DeleteSharedResource(context.Background(), resourceID)
}

// RefreshResource extends the TTL of a resource.
func (rp *ResourcePool) RefreshResource(resourceID string) error {
	pg, ok := rp.store.(*PostgresStore)
	if !ok {
		return fmt.Errorf("postgres store required")
	}
	return pg.RefreshSharedResource(context.Background(), resourceID, 24*time.Hour)
}

// RunGC performs garbage collection on expired resources.
func (rp *ResourcePool) RunGC() (int, error) {
	pg, ok := rp.store.(*PostgresStore)
	if !ok {
		return 0, fmt.Errorf("postgres store required")
	}
	return pg.GCSharedResources(context.Background())
}

// generateRandomPassword generates a cryptographically secure random password.
func generateRandomPassword(length int) string {
	b := make([]byte, length)
	rand.Read(b)
	return hex.EncodeToString(b)[:length]
}
