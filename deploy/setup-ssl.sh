#!/bin/bash
# ============================================================
# RiftCloud — SSL + Reverse Proxy with Caddy
# Usage: bash setup-ssl.sh api.yourdomain.com
# ============================================================
set -e

DOMAIN=$1
if [ -z "$DOMAIN" ]; then
  echo "Usage: bash setup-ssl.sh api.yourdomain.com"
  exit 1
fi

echo "==> Installing Caddy..."
apt-get install -y debian-keyring debian-archive-keyring apt-transport-https curl
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | tee /etc/apt/sources.list.d/caddy-stable.list
apt-get update -qq
apt-get install -y caddy

echo "==> Writing Caddyfile..."
cat > /etc/caddy/Caddyfile <<EOF
$DOMAIN {
    reverse_proxy localhost:8080
    header {
        Access-Control-Allow-Origin *
        Access-Control-Allow-Methods "GET, POST, DELETE, OPTIONS"
        Access-Control-Allow-Headers "Content-Type, Authorization, X-API-Key"
    }
}
EOF

echo "==> Starting Caddy..."
systemctl enable caddy
systemctl restart caddy

echo ""
echo "============================================================"
echo "  SSL live at: https://$DOMAIN"
echo "  API health:  https://$DOMAIN/health"
echo "============================================================"
