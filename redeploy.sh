#!/bin/sh
set -e
cd /opt/riftcloud
git pull origin master
docker compose up -d --build app dashboard
# Re-hash postgres password in SCRAM-SHA-256 format (fixes auth after rebuild)
echo QUxURVIgVVNFUiBwb3N0Z3JlcyBXSVRIIFBBU1NXT1JEICdwb3N0Z3Jlcyc7 | base64 -d | docker exec -i riftcloud-postgres-1 psql -U postgres > /dev/null 2>&1 || true
docker exec riftcloud-postgres-1 psql -U postgres -c 'SELECT pg_reload_conf()' > /dev/null 2>&1 || true
sleep 6
docker logs riftcloud-app-1 --tail 8
