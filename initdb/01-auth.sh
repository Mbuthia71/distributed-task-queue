#!/bin/bash
# Runs on FRESH database init only (when data dir was empty).
# Sets password_encryption=md5 and ensures the postgres password
# is stored as an md5 hash so lib/pq can authenticate.
set -e
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<-EOSQL
    ALTER SYSTEM SET password_encryption = 'md5';
    SELECT pg_reload_conf();
    ALTER ROLE ${POSTGRES_USER} WITH PASSWORD '${POSTGRES_PASSWORD}';
EOSQL
