#!/bin/sh
set -e
cd /opt/riftcloud

echo "=== Pulling latest (updated pg_hba.conf) ==="
git pull origin master

echo "=== Force-recreating postgres with --hba-file config ==="
docker compose up -d --force-recreate postgres

echo "=== Waiting for postgres to be healthy ==="
for i in $(seq 1 30); do
  if docker exec riftcloud-postgres-1 pg_isready -U postgres > /dev/null 2>&1; then
    echo "Postgres healthy after ${i}s"
    break
  fi
  sleep 1
done

echo "=== Restarting app ==="
docker compose up -d --force-recreate app

sleep 8
echo "=== App logs ==="
docker logs riftcloud-app-1 --tail 6
