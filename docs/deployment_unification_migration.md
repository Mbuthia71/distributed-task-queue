# Deployment Model Unification Migration Plan

## Overview

This migration unifies the separate `Deployment` and `MonorepoDeployment` models into a single `Deployment` model with an optional `services` field. This fixes the production bug where the frontend crashes on `deployment.services.length` for single-service deployments.

## Current State

### Separate Tables
- `deployments` table: Single-service deployments (no services field)
- `monorepo_deployments` table: Multi-service deployments (services in JSONB column)
- Separate structs: `Deployment` vs `MonorepoDeployment`
- Duplicated CRUD logic for both models

### Problems
- Frontend crashes when accessing `deployment.services` on single-service deployments
- Rollback, env vars, custom domains, deletion have separate code paths
- No single source of truth for deployment data

## Target State

### Unified Table
- Single `deployments` table with:
  - `services JSONB` column (nullable/empty for single-service)
  - All existing columns from current `deployments` table
  - `root_path` column (for monorepo support)

### Unified Struct
```go
type Deployment struct {
    ID                   string            `json:"id"`
    OrgID                string            `json:"org_id"`
    Name                 string            `json:"name"`
    Repo                 string            `json:"repo"`
    Branch               string            `json:"branch"`
    Slug                 string            `json:"slug"`
    RootPath             string            `json:"root_path,omitempty"` // New: for monorepos
    Framework            FrameworkType     `json:"framework,omitempty"`
    Status               string            `json:"status"`
    URL                  string            `json:"url"`
    BuildLogs            string            `json:"build_logs,omitempty"`
    CommitSHA            string            `json:"commit_sha"`
    JobID                string            `json:"job_id"`
    EnvVars              map[string]string `json:"env_vars,omitempty"`
    CustomDomain         sql.NullString    `json:"custom_domain,omitempty"`
    CustomDomainVerified bool              `json:"custom_domain_verified"`
    CustomDomainSSL      bool              `json:"custom_domain_ssl"`
    Services             []Service         `json:"services,omitempty"` // New: unified field
    PreviousCommitSHA    sql.NullString    `json:"previous_commit_sha,omitempty"`
    PreviousArtifactPath sql.NullString    `json:"previous_artifact_path,omitempty"`
    CreatedAt            time.Time         `json:"created_at"`
    UpdatedAt            time.Time         `json:"updated_at"`
}
```

## Migration Steps

### Step 1: Add New Columns to `deployments` Table
```sql
ALTER TABLE deployments 
ADD COLUMN root_path TEXT,
ADD COLUMN services JSONB;
```

### Step 2: Migrate Data from `monorepo_deployments` to `deployments`
```sql
INSERT INTO deployments (
    id, org_id, name, repo, branch, slug, root_path, services, 
    status, created_at, updated_at
)
SELECT 
    md.id, 
    md.org_id, 
    COALESCE(md.repo || '-' || md.branch, md.id::text) as name,
    md.repo, 
    md.branch, 
    md.id as slug,
    md.root_path,
    md.services,
    md.status,
    md.created_at,
    md.updated_at
FROM monorepo_deployments md
ON CONFLICT (id) DO NOTHING;
```

### Step 3: Drop `monorepo_deployments` Table
```sql
DROP TABLE monorepo_deployments;
```

### Step 4: Update Go Code
1. Add `Services []Service` field to `Deployment` struct in `deployment_store.go`
2. Add `RootPath string` field to `Deployment` struct
3. Update all SQL queries to include `services` and `root_path` columns
4. Remove `MonorepoDeployment` struct from `monorepo.go`
5. Remove all `MonorepoDeployment` CRUD functions from `deployment_store.go`:
   - `CreateMonorepoDeployment`
   - `GetMonorepoDeployment`
   - `ListMonorepoDeployments`
   - `UpdateMonorepoDeploymentStatus`
   - `DeleteMonorepoDeployment`
   - `RollbackMonorepoDeployment`
6. Update `CreateDeployment` to handle optional `services` field
7. Update `GetDeployment` to unmarshal `services` JSONB
8. Update `ListDeployments` to unmarshal `services` JSONB
9. Update `RollbackDeployment` to handle multi-service rollback (currently separate in `RollbackMonorepoDeployment`)

### Step 5: Update Rollback Logic
The current `RollbackMonorepoDeployment` has bugs:
- Queries `deployments` table for previous commit info, but monorepo services are in `monorepo_deployments.services` JSONB
- Silent error handling with `if err != nil { continue }`

After unification, fix in `RollbackDeployment`:
```go
// Read from the correct source (services JSONB on the deployment itself)
// Add proper error handling
// Use transaction with SELECT ... FOR UPDATE
```

## Rollback Plan

If migration fails:
1. Restore from pre-migration database backup
2. Revert Go code changes
3. No data loss expected (backup required)

## Testing Checklist

- [ ] Single-service deployment creation works
- [ ] Multi-service deployment creation works
- [ ] Single-service deployment listing works
- [ ] Multi-service deployment listing works
- [ ] Rollback works for single-service
- [ ] Rollback works for multi-service
- [ ] Env vars work for both types
- [ ] Custom domains work for both types
- [ ] Deletion works for both types
- [ ] Frontend doesn't crash on `deployment.services.length`
- [ ] Frontend displays services for multi-service deployments

## Impact Assessment

### Breaking Changes
- Database schema change (requires migration)
- API contract change (Deployment now includes optional services field)
- Go struct change (MonorepoDeployment removed)

### Non-Breaking
- Frontend already has null safety guards (`deployment.services ?? []`)
- Existing single-service deployments get `services = null` (empty array in JSON)
- API endpoints remain the same

## Estimated Effort

- Schema migration: 15 minutes
- Go code changes: 2-3 hours
- Testing: 1-2 hours
- Total: 4-6 hours

## Notes

- This migration addresses the root cause of the frontend crash
- Eliminates code duplication between single and multi-service paths
- Simplifies future feature development
- Required before implementing Priorities 2-7 (state machine, rollback safety, etc.)
