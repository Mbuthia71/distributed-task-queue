#!/bin/sh
echo "=== Hash check ==="
docker exec -u postgres riftcloud-postgres-1 psql -c "SELECT md5('postgrespostgres') AS expected, left(rolpassword,36) AS stored FROM pg_authid WHERE rolname='postgres';"

echo ""
echo "=== Test direct connection from postgres container ==="
docker exec -u postgres riftcloud-postgres-1 psql "postgresql://postgres:postgres@localhost/taskqueue" -c "SELECT 1 AS ok;" 2>&1

echo ""
echo "=== Reset password explicitly ==="
docker exec -u postgres riftcloud-postgres-1 psql -c "ALTER ROLE postgres WITH PASSWORD 'postgres';"
docker exec -u postgres riftcloud-postgres-1 psql -c "SELECT left(rolpassword,36) FROM pg_authid WHERE rolname='postgres';"

echo ""
echo "=== Test again after reset ==="
docker exec -u postgres riftcloud-postgres-1 psql "postgresql://postgres:postgres@localhost/taskqueue" -c "SELECT 1 AS ok;" 2>&1

echo ""
echo "=== Restart app ==="
docker restart riftcloud-app-1
sleep 5
docker logs riftcloud-app-1 --tail 4
