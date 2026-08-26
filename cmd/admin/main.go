package main

import (
	"context"
	"flag"
	"fmt"
	"os"
	"time"

	"github.com/Mbuthia71/distributed-task-queue"
	"github.com/jackc/pgx/v5"
)

func main() {
	var email, password string
	flag.StringVar(&email, "email", "", "user email address")
	flag.StringVar(&password, "password", "", "new plain-text password")
	flag.Parse()

	if email == "" || password == "" {
		fmt.Fprintln(os.Stderr, "usage: go run cmd/admin/main.go reset-password -email user@example.com -password newpassword")
		os.Exit(1)
	}

	hash, err := taskqueue.HashPassword(password)
	if err != nil {
		fmt.Fprintf(os.Stderr, "hash password: %v\n", err)
		os.Exit(1)
	}

	dsn := os.Getenv("DATABASE_URL")
	if dsn == "" {
		fmt.Fprintln(os.Stderr, "DATABASE_URL env var is not set")
		os.Exit(1)
	}

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	conn, err := pgx.Connect(ctx, dsn)
	if err != nil {
		fmt.Fprintf(os.Stderr, "connect to database: %v\n", err)
		os.Exit(1)
	}
	defer conn.Close(ctx)

	tag, err := conn.Exec(ctx, "UPDATE users SET password_hash = $1 WHERE email = $2", hash, email)
	if err != nil {
		fmt.Fprintf(os.Stderr, "update password: %v\n", err)
		os.Exit(1)
	}

	if tag.RowsAffected() == 0 {
		fmt.Fprintf(os.Stderr, "no user found with email %s\n", email)
		os.Exit(1)
	}

	fmt.Printf("Password reset for %s\n", email)
}
