package taskqueue

import (
	"context"
	"database/sql"
	"fmt"
	"log/slog"
	"net"
	"sync"
	"time"

	"github.com/redis/go-redis/v9"
)

// ClusterNode represents a node in the Savannah Cloud cluster.
type ClusterNode struct {
	ID            string    `db:"id"`
	Hostname      string    `db:"hostname"`
	IPAddress     string    `db:"ip_address"`
	Port          int       `db:"port"`
	Role          string    `db:"role"` // primary, replica, standby
	ServiceType   string    `db:"service_type"` // postgres, redis, nameserver
	Status        string    `db:"status"` // healthy, unhealthy, offline
	LastHeartbeat time.Time `db:"last_heartbeat"`
	CreatedAt     time.Time `db:"created_at"`
	UpdatedAt     time.Time `db:"updated_at"`
}

// HAManager manages high-availability cluster operations.
type HAManager struct {
	db                *sql.DB
	redisCluster      *redis.ClusterClient
	localNodeID       string
	heartbeatInterval time.Duration
	healthCheckTTL    time.Duration
	failoverThreshold int // Number of missed heartbeats before failover
	nodesMutex        sync.RWMutex
	nodes             map[string]*ClusterNode
}

// NewHAManager creates a new HA manager.
func NewHAManager(db *sql.DB, redisAddrs []string, localNodeID string) (*HAManager, error) {
	// Initialize Redis cluster client
	redisCluster := redis.NewClusterClient(&redis.ClusterOptions{
		Addrs: redisAddrs,
	})

	// Test connection
	if err := redisCluster.Ping(context.Background()).Err(); err != nil {
		return nil, fmt.Errorf("failed to connect to Redis cluster: %w", err)
	}

	return &HAManager{
		db:                db,
		redisCluster:      redisCluster,
		localNodeID:       localNodeID,
		heartbeatInterval: 10 * time.Second,
		healthCheckTTL:    30 * time.Second,
		failoverThreshold: 3,
		nodes:             make(map[string]*ClusterNode),
	}, nil
}

// RegisterNode registers a node in the cluster.
func (hm *HAManager) RegisterNode(ctx context.Context, node *ClusterNode) error {
	query := `
		INSERT INTO cluster_nodes (id, hostname, ip_address, port, role, service_type, status, last_heartbeat, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW(), NOW())
		ON CONFLICT (id) DO UPDATE
		SET hostname = $2, ip_address = $3, port = $4, role = $5, service_type = $6, status = $7, last_heartbeat = NOW(), updated_at = NOW()
	`
	_, err := hm.db.ExecContext(ctx, query,
		node.ID, node.Hostname, node.IPAddress, node.Port, node.Role, node.ServiceType, node.Status)
	if err != nil {
		slog.Error("failed to register cluster node", "node_id", node.ID, "error", err)
		return err
	}

	// Cache node
	hm.nodesMutex.Lock()
	hm.nodes[node.ID] = node
	hm.nodesMutex.Unlock()

	slog.Info("cluster node registered", "node_id", node.ID, "role", node.Role, "service_type", node.ServiceType)
	return nil
}

// SendHeartbeat sends a heartbeat from the local node to the cluster.
func (hm *HAManager) SendHeartbeat(ctx context.Context) error {
	key := fmt.Sprintf("heartbeat:%s", hm.localNodeID)
	return hm.redisCluster.Set(ctx, key, time.Now().Unix(), hm.healthCheckTTL).Err()
}

// HeartbeatLoop sends periodic heartbeats.
func (hm *HAManager) HeartbeatLoop(ctx context.Context) {
	ticker := time.NewTicker(hm.heartbeatInterval)
	defer ticker.Stop()

	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			if err := hm.SendHeartbeat(ctx); err != nil {
				slog.Error("failed to send heartbeat", "error", err)
			}
		}
	}
}

// MonitorClusterHealth monitors the health of all cluster nodes.
func (hm *HAManager) MonitorClusterHealth(ctx context.Context) {
	ticker := time.NewTicker(hm.heartbeatInterval)
	defer ticker.Stop()

	missedHeartbeats := make(map[string]int)

	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			hm.checkNodeHealth(ctx, missedHeartbeats)
		}
	}
}

// checkNodeHealth checks the health of all nodes.
func (hm *HAManager) checkNodeHealth(ctx context.Context, missedHeartbeats map[string]int) {
	query := `
		SELECT id, hostname, ip_address, port, role, service_type, status, last_heartbeat, created_at, updated_at
		FROM cluster_nodes
		WHERE status = 'healthy'
	`
	rows, err := hm.db.QueryContext(ctx, query)
	if err != nil {
		slog.Error("failed to query cluster nodes", "error", err)
		return
	}
	defer rows.Close()

	for rows.Next() {
		var node ClusterNode
		if err := rows.Scan(
			&node.ID, &node.Hostname, &node.IPAddress, &node.Port, &node.Role, &node.ServiceType, &node.Status, &node.LastHeartbeat, &node.CreatedAt, &node.UpdatedAt); err != nil {
			slog.Error("failed to scan cluster node", "error", err)
			continue
		}

		// Check heartbeat in Redis
		key := fmt.Sprintf("heartbeat:%s", node.ID)
		val, err := hm.redisCluster.Get(ctx, key).Result()
		if err == redis.Nil {
			// Heartbeat missing
			missedHeartbeats[node.ID]++
			slog.Warn("missed heartbeat", "node_id", node.ID, "missed_count", missedHeartbeats[node.ID])

			if missedHeartbeats[node.ID] >= hm.failoverThreshold {
				// Trigger failover
				hm.triggerFailover(ctx, &node)
				delete(missedHeartbeats, node.ID)
			}
		} else if err == nil {
			// Heartbeat received, reset counter
			missedHeartbeats[node.ID] = 0
			slog.Debug("heartbeat received", "node_id", node.ID, "timestamp", val)
		}
	}
}

// triggerFailover handles failover when a node becomes unhealthy.
func (hm *HAManager) triggerFailover(ctx context.Context, failedNode *ClusterNode) {
	slog.Warn("triggering failover", "failed_node_id", failedNode.ID, "service_type", failedNode.ServiceType)

	// Mark node as offline
	_ = hm.updateNodeStatus(ctx, failedNode.ID, "offline")

	switch failedNode.ServiceType {
	case "postgres":
		hm.failoverPostgres(ctx, failedNode)
	case "redis":
		hm.failoverRedis(ctx, failedNode)
	case "nameserver":
		hm.failoverNameserver(ctx, failedNode)
	}
}

// failoverPostgres promotes a replica to primary.
func (hm *HAManager) failoverPostgres(ctx context.Context, failedNode *ClusterNode) {
	slog.Info("initiating PostgreSQL failover", "failed_primary", failedNode.ID)

	// Find a healthy replica
	query := `
		SELECT id, hostname, ip_address, port, role, service_type, status, last_heartbeat, created_at, updated_at
		FROM cluster_nodes
		WHERE service_type = 'postgres' AND role = 'replica' AND status = 'healthy'
		ORDER BY last_heartbeat DESC
		LIMIT 1
	`
	var replica ClusterNode
	err := hm.db.QueryRowContext(ctx, query).Scan(
		&replica.ID, &replica.Hostname, &replica.IPAddress, &replica.Port, &replica.Role, &replica.ServiceType, &replica.Status, &replica.LastHeartbeat, &replica.CreatedAt, &replica.UpdatedAt)
	if err != nil {
		slog.Error("no healthy replica found for failover", "error", err)
		return
	}

	// Promote replica to primary
	replica.Role = "primary"
	if err := hm.RegisterNode(ctx, &replica); err != nil {
		slog.Error("failed to promote replica", "replica_id", replica.ID, "error", err)
		return
	}

	slog.Info("PostgreSQL failover complete", "new_primary", replica.ID)
}

// failoverRedis handles Redis cluster failover.
func (hm *HAManager) failoverRedis(ctx context.Context, failedNode *ClusterNode) {
	slog.Info("initiating Redis failover", "failed_node", failedNode.ID)

	// Redis cluster handles failover automatically
	// Just mark the node as offline and update cluster topology
	_ = hm.updateNodeStatus(ctx, failedNode.ID, "offline")

	slog.Info("Redis failover initiated", "failed_node", failedNode.ID)
}

// failoverNameserver handles nameserver failover.
func (hm *HAManager) failoverNameserver(ctx context.Context, failedNode *ClusterNode) {
	slog.Info("initiating nameserver failover", "failed_node", failedNode.ID)

	// Find a healthy standby nameserver
	query := `
		SELECT id, hostname, ip_address, port, role, service_type, status, last_heartbeat, created_at, updated_at
		FROM cluster_nodes
		WHERE service_type = 'nameserver' AND role = 'standby' AND status = 'healthy'
		ORDER BY last_heartbeat DESC
		LIMIT 1
	`
	var standby ClusterNode
	err := hm.db.QueryRowContext(ctx, query).Scan(
		&standby.ID, &standby.Hostname, &standby.IPAddress, &standby.Port, &standby.Role, &standby.ServiceType, &standby.Status, &standby.LastHeartbeat, &standby.CreatedAt, &standby.UpdatedAt)
	if err != nil {
		slog.Error("no healthy standby nameserver found", "error", err)
		return
	}

	// Promote standby to primary
	standby.Role = "primary"
	if err := hm.RegisterNode(ctx, &standby); err != nil {
		slog.Error("failed to promote standby nameserver", "standby_id", standby.ID, "error", err)
		return
	}

	slog.Info("nameserver failover complete", "new_primary", standby.ID)
}

// updateNodeStatus updates the status of a cluster node.
func (hm *HAManager) updateNodeStatus(ctx context.Context, nodeID, status string) error {
	query := `UPDATE cluster_nodes SET status = $1, updated_at = NOW() WHERE id = $2`
	_, err := hm.db.ExecContext(ctx, query, status, nodeID)
	if err != nil {
		slog.Error("failed to update node status", "node_id", nodeID, "status", status, "error", err)
		return err
	}

	// Update cache
	hm.nodesMutex.Lock()
	if node, ok := hm.nodes[nodeID]; ok {
		node.Status = status
	}
	hm.nodesMutex.Unlock()

	return nil
}

// GetClusterStatus returns the current status of all cluster nodes.
func (hm *HAManager) GetClusterStatus(ctx context.Context) (map[string]*ClusterNode, error) {
	query := `
		SELECT id, hostname, ip_address, port, role, service_type, status, last_heartbeat, created_at, updated_at
		FROM cluster_nodes
		ORDER BY service_type, role
	`
	rows, err := hm.db.QueryContext(ctx, query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	nodes := make(map[string]*ClusterNode)
	for rows.Next() {
		var node ClusterNode
		if err := rows.Scan(
			&node.ID, &node.Hostname, &node.IPAddress, &node.Port, &node.Role, &node.ServiceType, &node.Status, &node.LastHeartbeat, &node.CreatedAt, &node.UpdatedAt); err != nil {
			slog.Error("failed to scan cluster node", "error", err)
			continue
		}
		nodes[node.ID] = &node
	}

	return nodes, rows.Err()
}

// DistributedLock provides distributed locking via Redis.
type DistributedLock struct {
	key       string
	value     string
	ttl       time.Duration
	redisCluster *redis.ClusterClient
}

// AcquireLock acquires a distributed lock.
func (hm *HAManager) AcquireLock(ctx context.Context, lockKey string, ttl time.Duration) (*DistributedLock, error) {
	lockValue := fmt.Sprintf("%d", time.Now().UnixNano())
	ok, err := hm.redisCluster.SetNX(ctx, lockKey, lockValue, ttl).Result()
	if err != nil {
		return nil, err
	}

	if !ok {
		return nil, fmt.Errorf("failed to acquire lock: %s", lockKey)
	}

	return &DistributedLock{
		key:           lockKey,
		value:         lockValue,
		ttl:           ttl,
		redisCluster: hm.redisCluster,
	}, nil
}

// ReleaseLock releases a distributed lock.
func (lock *DistributedLock) ReleaseLock(ctx context.Context) error {
	// Use Lua script to ensure we only delete our own lock
	script := `
		if redis.call("get", KEYS[1]) == ARGV[1] then
			return redis.call("del", KEYS[1])
		else
			return 0
		end
	`
	return lock.redisCluster.Eval(ctx, script, []string{lock.key}, lock.value).Err()
}

// RenewLock renews a distributed lock.
func (lock *DistributedLock) RenewLock(ctx context.Context) error {
	return lock.redisCluster.Expire(ctx, lock.key, lock.ttl).Err()
}

// PostgreSQLReplication manages PostgreSQL replication setup.
type PostgreSQLReplication struct {
	db           *sql.DB
	primaryNode  *ClusterNode
	replicaNodes []*ClusterNode
}

// NewPostgreSQLReplication creates a new PostgreSQL replication manager.
func NewPostgreSQLReplication(db *sql.DB, primaryNode *ClusterNode) *PostgreSQLReplication {
	return &PostgreSQLReplication{
		db:          db,
		primaryNode: primaryNode,
	}
}

// AddReplica adds a replica node to the replication setup.
func (pr *PostgreSQLReplication) AddReplica(ctx context.Context, replicaNode *ClusterNode) error {
	slog.Info("adding PostgreSQL replica", "replica_id", replicaNode.ID, "primary_id", pr.primaryNode.ID)

	// In production, this would:
	// 1. Create a base backup from primary
	// 2. Configure recovery.conf on replica
	// 3. Start replication

	pr.replicaNodes = append(pr.replicaNodes, replicaNode)
	return nil
}

// GetReplicationStatus returns the current replication status.
func (pr *PostgreSQLReplication) GetReplicationStatus(ctx context.Context) (map[string]interface{}, error) {
	status := map[string]interface{}{
		"primary": pr.primaryNode.ID,
		"replicas": len(pr.replicaNodes),
	}

	// Query pg_stat_replication on primary
	query := `SELECT client_addr, state, sync_state, write_lag FROM pg_stat_replication`
	rows, err := pr.db.QueryContext(ctx, query)
	if err != nil {
		return status, err
	}
	defer rows.Close()

	var replicationStats []map[string]interface{}
	for rows.Next() {
		var clientAddr, state, syncState string
		var writeLag interface{}
		if err := rows.Scan(&clientAddr, &state, &syncState, &writeLag); err != nil {
			continue
		}
		replicationStats = append(replicationStats, map[string]interface{}{
			"client_addr": clientAddr,
			"state":       state,
			"sync_state":  syncState,
			"write_lag":   writeLag,
		})
	}

	status["replication_stats"] = replicationStats
	return status, nil
}

// RedisClusterInfo returns information about the Redis cluster.
func (hm *HAManager) RedisClusterInfo(ctx context.Context) (map[string]interface{}, error) {
	info := make(map[string]interface{})

	// Get cluster info
	clusterInfo := hm.redisCluster.ClusterInfo(ctx)
	if clusterInfo.Err() == nil {
		info["cluster_state"] = clusterInfo.Val()
	}

	// Get node info
	nodes := hm.redisCluster.ClusterNodes(ctx)
	if nodes.Err() == nil {
		info["nodes"] = nodes.Val()
	}

	return info, nil
}

// HealthCheckEndpoint returns health status for monitoring.
func (hm *HAManager) HealthCheckEndpoint(ctx context.Context) (map[string]interface{}, error) {
	status := map[string]interface{}{
		"timestamp": time.Now(),
		"node_id":   hm.localNodeID,
	}

	// Check database connectivity
	if err := hm.db.PingContext(ctx); err != nil {
		status["database"] = "unhealthy"
		status["database_error"] = err.Error()
	} else {
		status["database"] = "healthy"
	}

	// Check Redis connectivity
	if err := hm.redisCluster.Ping(ctx).Err(); err != nil {
		status["redis"] = "unhealthy"
		status["redis_error"] = err.Error()
	} else {
		status["redis"] = "healthy"
	}

	// Get cluster status
	clusterStatus, err := hm.GetClusterStatus(ctx)
	if err == nil {
		status["cluster_nodes"] = len(clusterStatus)
		healthyNodes := 0
		for _, node := range clusterStatus {
			if node.Status == "healthy" {
				healthyNodes++
			}
		}
		status["healthy_nodes"] = healthyNodes
	}

	return status, nil
}

// WaitForQuorum waits for a quorum of nodes to be healthy.
func (hm *HAManager) WaitForQuorum(ctx context.Context, timeout time.Duration) error {
	deadline := time.Now().Add(timeout)

	for {
		if time.Now().After(deadline) {
			return fmt.Errorf("quorum timeout")
		}

		clusterStatus, err := hm.GetClusterStatus(ctx)
		if err != nil {
			time.Sleep(1 * time.Second)
			continue
		}

		// Calculate quorum (majority of nodes)
		totalNodes := len(clusterStatus)
		healthyNodes := 0
		for _, node := range clusterStatus {
			if node.Status == "healthy" {
				healthyNodes++
			}
		}

		if healthyNodes > totalNodes/2 {
			slog.Info("quorum achieved", "healthy_nodes", healthyNodes, "total_nodes", totalNodes)
			return nil
		}

		time.Sleep(1 * time.Second)
	}
}

// IsLeader checks if the local node is the cluster leader.
func (hm *HAManager) IsLeader(ctx context.Context) (bool, error) {
	key := "cluster:leader"
	leader, err := hm.redisCluster.Get(ctx, key).Result()
	if err == redis.Nil {
		return false, nil
	}
	if err != nil {
		return false, err
	}

	return leader == hm.localNodeID, nil
}

// BecomeLeader attempts to become the cluster leader.
func (hm *HAManager) BecomeLeader(ctx context.Context, ttl time.Duration) error {
	key := "cluster:leader"
	ok, err := hm.redisCluster.SetNX(ctx, key, hm.localNodeID, ttl).Result()
	if err != nil {
		return err
	}

	if !ok {
		return fmt.Errorf("failed to become leader")
	}

	slog.Info("became cluster leader", "node_id", hm.localNodeID)
	return nil
}

// RenewLeadership renews the leadership lease.
func (hm *HAManager) RenewLeadership(ctx context.Context, ttl time.Duration) error {
	key := "cluster:leader"
	return hm.redisCluster.Expire(ctx, key, ttl).Err()
}

// LeadershipLoop manages leadership election and renewal.
func (hm *HAManager) LeadershipLoop(ctx context.Context) {
	ticker := time.NewTicker(5 * time.Second)
	defer ticker.Stop()

	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			isLeader, err := hm.IsLeader(ctx)
			if err != nil {
				slog.Error("failed to check leadership", "error", err)
				continue
			}

			if isLeader {
				// Renew leadership
				if err := hm.RenewLeadership(ctx, 15*time.Second); err != nil {
					slog.Error("failed to renew leadership", "error", err)
				}
			} else {
				// Try to become leader
				if err := hm.BecomeLeader(ctx, 15*time.Second); err != nil {
					slog.Debug("failed to become leader", "error", err)
				}
			}
		}
	}
}
