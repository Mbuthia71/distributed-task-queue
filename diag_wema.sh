#!/bin/bash
echo "=== DEPLOYMENT DB RECORD ==="
docker exec riftcloud-postgres-1 psql -U postgres -d riftcloud -c "SELECT id, repo, name, slug, status, url, commit_sha, created_at FROM deployments WHERE repo ILIKE '%wema%' OR name ILIKE '%wema%' OR slug ILIKE '%wema%' ORDER BY created_at DESC LIMIT 5;"

echo ""
echo "=== DOCKER PS (wema related) ==="
docker ps -a | grep -i wema

echo ""
echo "=== CONTAINER LOGS (if exists) ==="
CID=$(docker ps -a --filter "name=wema" --format "{{.ID}}" | head -1)
if [ -n "$CID" ]; then
  echo "Container ID: $CID"
  docker logs "$CID" --tail 100
  echo ""
  echo "=== CONTAINER INSPECT ENV ==="
  docker inspect "$CID" --format '{{range .Config.Env}}{{println .}}{{end}}'
  echo ""
  echo "=== CONTAINER STATUS ==="
  docker inspect "$CID" --format 'Status={{.State.Status}} RestartCount={{.RestartCount}} ExitCode={{.State.ExitCode}} Error={{.State.Error}}'
else
  echo "No container found matching 'wema'"
fi
