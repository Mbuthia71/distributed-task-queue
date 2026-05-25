#!/bin/sh
set -e
cd /opt/riftcloud
git pull origin master
docker compose up -d --build app dashboard
# Reload pg_hba.conf so password auth method is always active
docker exec riftcloud-postgres-1 psql -U postgres -c 'SELECT pg_reload_conf()' > /dev/null 2>&1 || true
sleep 6
docker logs riftcloud-app-1 --tail 8
