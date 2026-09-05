#!/bin/sh
echo "=== Current hash vs expected ==="
docker exec -u postgres riftcloud-postgres-1 psql -c "SELECT md5('postgrespostgres') AS expected_md5, left(rolpassword,50) AS stored FROM pg_authid WHERE rolname='postgres';"

echo ""
echo "=== postgresql.auto.conf ==="
docker exec riftcloud-postgres-1 cat /var/lib/postgresql/data/postgresql.auto.conf 2>&1

echo ""
echo "=== Check if any other sessions altered the role ==="
docker exec -u postgres riftcloud-postgres-1 psql -c "SELECT query, query_start FROM pg_stat_activity WHERE query ILIKE '%alter role%' OR query ILIKE '%password%' LIMIT 5;" 2>&1

echo ""
echo "=== Fix now ==="
docker exec -u postgres riftcloud-postgres-1 psql -c "ALTER SYSTEM SET password_encryption = 'scram-sha-256';"
docker exec -u postgres riftcloud-postgres-1 psql -c "SELECT pg_reload_conf();"
docker exec -u postgres riftcloud-postgres-1 psql -c "ALTER ROLE postgres WITH PASSWORD 'postgres';"
docker exec -u postgres riftcloud-postgres-1 psql -c "SELECT left(rolpassword,20) FROM pg_authid WHERE rolname='postgres';"

echo ""
echo "=== Restart app ==="
docker restart riftcloud-app-1
sleep 8
docker logs riftcloud-app-1 --tail 4
