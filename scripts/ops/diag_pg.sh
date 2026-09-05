#!/bin/sh
echo "=== Container command ==="
docker inspect riftcloud-postgres-1 --format '{{json .Config.Cmd}}'

echo ""
echo "=== hba_file GUC ==="
docker exec -u postgres riftcloud-postgres-1 psql -c "SHOW hba_file;" 2>&1

echo ""
echo "=== Mounted file contents ==="
docker exec riftcloud-postgres-1 cat /etc/postgresql/pg_hba.conf 2>&1 || echo "FILE NOT FOUND"

echo ""
echo "=== Data dir pg_hba.conf tail ==="
docker exec riftcloud-postgres-1 tail -5 /var/lib/postgresql/data/pg_hba.conf 2>&1

echo ""
echo "=== password_encryption setting ==="
docker exec -u postgres riftcloud-postgres-1 psql -c "SHOW password_encryption;" 2>&1

echo ""
echo "=== postgres role password prefix ==="
docker exec -u postgres riftcloud-postgres-1 psql -c "SELECT left(rolpassword,30) FROM pg_authid WHERE rolname='postgres';" 2>&1
