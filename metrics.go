package taskqueue

import (
	"github.com/prometheus/client_golang/prometheus"
	"github.com/prometheus/client_golang/prometheus/promauto"
)

// Package-level Prometheus metrics.
// promauto registers them with the default registry automatically.
var (
	MetricJobsQueuedTotal = promauto.NewCounter(prometheus.CounterOpts{
		Name: "jobs_queued_total",
		Help: "Total number of jobs pushed to the queue.",
	})

	MetricJobsCompletedTotal = promauto.NewCounter(prometheus.CounterOpts{
		Name: "jobs_completed_total",
		Help: "Total number of jobs completed successfully.",
	})

	MetricJobsFailedTotal = promauto.NewCounter(prometheus.CounterOpts{
		Name: "jobs_failed_total",
		Help: "Total number of jobs that failed (exhausted retries or error).",
	})

	MetricWorkerPoolSize = promauto.NewGauge(prometheus.GaugeOpts{
		Name: "worker_pool_size",
		Help: "Number of worker goroutines currently running.",
	})
)
