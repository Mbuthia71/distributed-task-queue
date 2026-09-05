#!/bin/bash
echo "=== DEPLOYMENT DB RECORD ==="
docker exec riftcloud-postgres-1 psql -U postgres -d riftcloud -c "SELECT id, repo, name, slug, status, url, created_at FROM deployments WHERE repo ILIKE '%wema%' ORDER BY created_at DESC LIMIT 5;"

echo ""
echo "=== DOCKER PS (wema related) ==="
docker ps -a | grep -i wema

echo ""
echo "=== NGINX CONFIG FOR WEMA ==="
find /etc/nginx -iname "*wema*" -exec echo {} \; -exec cat {} \;
find /var/deployments -iname "*wema*" 2>/dev/null | head -20

echo ""
echo "=== NGINX SITES-ENABLED LIST ==="
ls -la /etc/nginx/sites-enabled/ 2>/dev/null | grep -i wema

echo ""
echo "=== NGINX ERROR LOG (last 40 lines) ==="
tail -40 /var/log/nginx/error.log

echo ""
echo "=== CADDY CHECK (if used instead) ==="
which caddy 2>/dev/null && cat /etc/caddy/Caddyfile 2>/dev/null | grep -A 10 -i wema
