#!/bin/bash
set -e
cd /opt/riftcloud
echo "=== Pulling latest code ==="
git pull origin master

echo "=== Rebuilding app image ==="
docker compose build app

echo "=== Restarting app container ==="
docker compose up -d app

echo "=== Waiting for app to come up ==="
sleep 5
docker ps --filter "name=riftcloud-app" --format "{{.Names}}\t{{.Status}}"

echo "=== Tail app logs ==="
docker compose logs --tail 30 app
