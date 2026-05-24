#!/bin/sh
set -e
cd /opt/riftcloud

echo "=== Pull updated pg_hba.conf and docker-compose.yml ==="
git pull origin master

echo "=== Set password_encryption to scram-sha-256 and reset password ==="
docker exec -u postgres riftcloud-postgres-1 psql -c "ALTER SYSTEM SET password_encryption = 'scram-sha-256';"
docker exec -u postgres riftcloud-postgres-1 psql -c "SELECT pg_reload_conf();"
docker exec -u postgres riftcloud-postgres-1 psql -c "ALTER ROLE postgres WITH PASSWORD 'postgres';"

echo "=== Copy updated pg_hba.conf into mounted path (already mounted via volume) ==="
docker exec -u postgres riftcloud-postgres-1 psql -c "SELECT pg_reload_conf();"

echo "=== Verify hash prefix ==="
docker exec -u postgres riftcloud-postgres-1 psql -c "SELECT left(rolpassword,30) FROM pg_authid WHERE rolname='postgres';"

echo "=== Verify pg_hba.conf ==="
docker exec riftcloud-postgres-1 head -3 /etc/postgresql/pg_hba.conf

echo "=== Restart app ==="
docker restart riftcloud-app-1
sleep 8
docker logs riftcloud-app-1 --tail 5
