#!/bin/bash
set -e
echo "Resetting postgres password with scram-sha-256..."
docker exec riftcloud-postgres-1 psql -U postgres -d postgres \
  -c "SET password_encryption='scram-sha-256'" \
  -c "ALTER USER postgres WITH PASSWORD 'postgres'"
echo "Restarting app..."
docker restart riftcloud-app-1
sleep 4
docker logs riftcloud-app-1 --tail=8
