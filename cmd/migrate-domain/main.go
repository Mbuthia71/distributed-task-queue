package main

import (
	"context"
	"flag"
	"fmt"
	"os"
	"time"

	"github.com/jackc/pgx/v5"
)

func main() {
	var domain, fromEmail, toEmail string
	flag.StringVar(&domain, "domain", "", "custom domain to migrate (e.g. campusluku.co.ke)")
	flag.StringVar(&fromEmail, "from", "", "email of the old/lost account")
	flag.StringVar(&toEmail, "to", "", "email of the new account")
	flag.Parse()

	if domain == "" || fromEmail == "" || toEmail == "" {
		fmt.Fprintln(os.Stderr, "usage: go run cmd/migrate-domain/main.go -domain campusluku.co.ke -from old@example.com -to new@example.com")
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

	var fromOrgID, toOrgID string
	if err := conn.QueryRow(ctx, "SELECT org_id FROM users WHERE email=$1", fromEmail).Scan(&fromOrgID); err != nil {
		fmt.Fprintf(os.Stderr, "find old account %s: %v\n", fromEmail, err)
		os.Exit(1)
	}
	if err := conn.QueryRow(ctx, "SELECT org_id FROM users WHERE email=$1", toEmail).Scan(&toOrgID); err != nil {
		fmt.Fprintf(os.Stderr, "find new account %s: %v\n", toEmail, err)
		os.Exit(1)
	}

	if fromOrgID == toOrgID {
		fmt.Println("Both emails already belong to the same org; nothing to do.")
		return
	}

	tx, err := conn.Begin(ctx)
	if err != nil {
		fmt.Fprintf(os.Stderr, "begin transaction: %v\n", err)
		os.Exit(1)
	}
	defer tx.Rollback(ctx)

	// 1. custom_domains
	if _, err := tx.Exec(ctx, "UPDATE custom_domains SET org_id=$1 WHERE org_id=$2 AND hostname=$3", toOrgID, fromOrgID, domain); err != nil {
		fmt.Fprintf(os.Stderr, "migrate custom_domains: %v\n", err)
		os.Exit(1)
	}

	// 2. deployments that had this custom domain
	if _, err := tx.Exec(ctx, "UPDATE deployments SET org_id=$1, updated_at=NOW() WHERE org_id=$2 AND custom_domain=$3", toOrgID, fromOrgID, domain); err != nil {
		fmt.Fprintf(os.Stderr, "migrate deployments: %v\n", err)
		os.Exit(1)
	}

	// 3. stacks that had this custom domain
	if _, err := tx.Exec(ctx, "UPDATE stacks SET org_id=$1, updated_at=NOW() WHERE org_id=$2 AND custom_domain=$3", toOrgID, fromOrgID, domain); err != nil {
		fmt.Fprintf(os.Stderr, "migrate stacks: %v\n", err)
		os.Exit(1)
	}

	if err := tx.Commit(ctx); err != nil {
		fmt.Fprintf(os.Stderr, "commit transaction: %v\n", err)
		os.Exit(1)
	}

	fmt.Printf("Migrated %s from %s (org %s) to %s (org %s)\n", domain, fromEmail, fromOrgID, toEmail, toOrgID)
}
