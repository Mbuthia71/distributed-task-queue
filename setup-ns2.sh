#!/bin/bash
# Run on ns2 (178.105.174.229) to set up PowerDNS secondary nameserver
set -e

echo "=== Installing Docker ==="
apt-get update -qq
apt-get install -y -qq ca-certificates curl gnupg
install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | gpg --dearmor -o /etc/apt/keyrings/docker.gpg
chmod a+r /etc/apt/keyrings/docker.gpg
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] \
  https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" \
  > /etc/apt/sources.list.d/docker.list
apt-get update -qq
apt-get install -y -qq docker-ce docker-ce-cli containerd.io docker-compose-plugin

echo "=== Creating /opt/pdns-secondary ==="
mkdir -p /opt/pdns-secondary

cat > /opt/pdns-secondary/pdns.conf << 'EOF'
# PowerDNS Authoritative Server 4.9 — ns2 (secondary)
launch=gsqlite3
gsqlite3-database=/var/lib/powerdns/pdns.sqlite3

api=yes
api-key=sc_pdns_key_change_in_prod
webserver=yes
webserver-address=0.0.0.0
webserver-port=8081
webserver-allow-from=0.0.0.0/0,::/0

secondary=yes
autosecondary=yes
allow-axfr-ips=178.105.152.34

local-address=0.0.0.0
local-port=53
default-ttl=300
loglevel=4
EOF

cat > /opt/pdns-secondary/docker-compose.yml << 'EOF'
version: '3.9'
services:
  pdns:
    image: powerdns/pdns-auth-49:latest
    ports:
      - "53:53/tcp"
      - "53:53/udp"
    volumes:
      - pdns_data:/var/lib/powerdns
      - ./pdns.conf:/etc/powerdns/pdns.conf:ro
    restart: unless-stopped
volumes:
  pdns_data:
EOF

echo "=== Starting PowerDNS secondary ==="
cd /opt/pdns-secondary
docker compose up -d
sleep 5
docker compose logs --tail=10

echo ""
echo "=== ns2.savannahcloud.com is up ==="
echo "Point ns2.savannahcloud.com A record -> 178.105.174.229"
echo "Point ns2.savannahcloud.com AAAA record if available"
echo "Register glue records with your registrar:"
echo "  ns1.savannahcloud.com -> 178.105.152.34"
echo "  ns2.savannahcloud.com -> 178.105.174.229"
