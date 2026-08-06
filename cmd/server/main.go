package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"strconv"
	"syscall"
	"time"

	taskqueue "github.com/Mbuthia71/distributed-task-queue"
	"github.com/redis/go-redis/v9"
)

func main() {
	// Structured JSON logging to stdout — consumed by any log aggregator.
	slog.SetDefault(slog.New(slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{
		Level: slog.LevelInfo,
	})))

	port := envOr("PORT", "8080")
	redisURL := envOr("REDIS_URL", "redis://localhost:6379")
	dbURL := envOr("DATABASE_URL", "postgres://postgres:postgres@localhost:5432/taskqueue?sslmode=disable")
	workerCount, _ := strconv.Atoi(envOr("WORKER_COUNT", "4"))

	slog.Info("starting rift cloud task queue",
		"port", port,
		"workers", workerCount,
		"redis", redisURL,
	)

	// --- Redis queue --------------------------------------------------------
	ropts, err := redis.ParseURL(redisURL)
	if err != nil {
		slog.Error("invalid REDIS_URL", "err", err)
		os.Exit(1)
	}
	redisClient := redis.NewClient(ropts)
	if err := redisClient.Ping(context.Background()).Err(); err != nil {
		slog.Error("redis connect failed", "err", err)
		os.Exit(1)
	}
	rq := taskqueue.NewRedisQueue(redisClient, "jobs", "jobs:failed")
	slog.Info("redis connected")

	// --- Postgres store -----------------------------------------------------
	pg, err := taskqueue.NewPostgresStore(dbURL)
	if err != nil {
		slog.Error("postgres connect failed", "err", err)
		os.Exit(1)
	}
	slog.Info("postgres connected")

	// --- WebSocket hub ------------------------------------------------------
	hub := taskqueue.NewHub()

	// --- Persistent queue (Redis + Postgres + WebSocket events) -------------
	pq := taskqueue.NewPersistentQueue(rq, pg).WithEmitter(hub)

	// --- Session manager (Redis-backed sliding-window) ---------------------
	sessions := taskqueue.NewSessionManager(redisClient)

	// --- HTTP server --------------------------------------------------------
	srv := taskqueue.NewServer(pq, pg, pg, sessions)
	srv.RegisterHub(hub)
	if secret := os.Getenv("GITHUB_WEBHOOK_SECRET"); secret != "" {
		srv.RegisterGitHubWebhook()
		slog.Info("github webhook registered")
	}

	// --- Worker pool --------------------------------------------------------
	pool := taskqueue.NewWorkerPool(pq, workerCount)
	pool.Register("send_email", taskqueue.SendEmailHandler)
	pool.Register("send_sms", taskqueue.SendSMSHandler)
	pool.Register("webhook", taskqueue.WebhookHandler)
	pool.Register("generate_pdf", taskqueue.GeneratePDFHandler)
	pool.Register("git_deploy", taskqueue.NewViteDeployHandler(pg, srv.DeploymentLogHub()))
	pool.Register("stack_deploy", taskqueue.NewStackDeployHandler(pg, srv.DeploymentLogHub()))

	if os.Getenv("RESEND_API_KEY") != "" {
		slog.Info("resend email delivery enabled")
	} else {
		slog.Warn("RESEND_API_KEY not set — send_email jobs will fail")
	}
	if os.Getenv("AT_API_KEY") != "" {
		slog.Info("africa's talking SMS enabled")
	} else {
		slog.Warn("AT_API_KEY not set — send_sms jobs will fail")
	}

	srv.StartDomainVerifier()

	// Root context — cancelling it drains all workers.
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()

	go pool.Start(ctx)

	// --- HTTP listener ------------------------------------------------------
	httpSrv := &http.Server{
		Addr:         ":" + port,
		Handler:      srv,
		ReadTimeout:  15 * time.Second,
		WriteTimeout: 30 * time.Second,
		IdleTimeout:  60 * time.Second,
	}

	go func() {
		slog.Info("http server listening", "addr", httpSrv.Addr)
		if err := httpSrv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			slog.Error("http server error", "err", err)
			os.Exit(1)
		}
	}()

	// --- Graceful shutdown --------------------------------------------------
	sigCh := make(chan os.Signal, 1)
	signal.Notify(sigCh, syscall.SIGINT, syscall.SIGTERM)
	sig := <-sigCh
	slog.Info("shutdown signal received", "signal", sig.String())

	// 1. Stop accepting new HTTP requests (30 s deadline).
	shutdownCtx, shutdownCancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer shutdownCancel()
	if err := httpSrv.Shutdown(shutdownCtx); err != nil {
		slog.Warn("http shutdown error", "err", err)
	}

	// 2. Cancel worker context so no new jobs are picked up.
	cancel()

	// 3. Wait for in-flight jobs to finish (they were already popped).
	pool.Wait()

	slog.Info("shutdown complete")
}

func envOr(key, def string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return def
}
