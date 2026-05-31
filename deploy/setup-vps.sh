#!/bin/bash
# Setup VPS for Savannah Cloud Console Releases
# Run on VPS: ssh root@178.105.152.34 'bash <(curl -sL https://raw.githubusercontent.com/Mbuthia71/distributed-task-queue/master/deploy/setup-vps.sh)'

set -e

DOMAIN="releases.savannahcloud.com"
RELEASES_DIR="/var/www/releases.savannahcloud.com"

echo "╔════════════════════════════════════════════════════════════════╗"
echo "║     Setting up $DOMAIN on VPS                    ║"
echo "╚════════════════════════════════════════════════════════════════╝"
echo ""

# Create releases directory
echo "📁 Creating releases directory..."
mkdir -p "$RELEASES_DIR"
cd "$RELEASES_DIR"

# Download release files
echo "⬇️  Downloading release files..."
curl -sL https://raw.githubusercontent.com/Mbuthia71/distributed-task-queue/master/releases/index.html -o index.html
curl -sL https://raw.githubusercontent.com/Mbuthia71/distributed-task-queue/master/releases/install-from-source.sh -o install-from-source.sh
curl -sL https://raw.githubusercontent.com/Mbuthia71/distributed-task-queue/master/releases/README.md -o README.md
chmod +x install-from-source.sh

echo "✓ Files downloaded"
echo ""

# Create Nginx config
echo "⚙️  Configuring Nginx..."
cat > /etc/nginx/sites-available/$DOMAIN << 'NGINX_CONFIG'
server {
    listen 80;
    listen [::]:80;
    server_name releases.savannahcloud.com;
    root /var/www/releases.savannahcloud.com;
    index index.html;

    # Cache scripts for 1 hour
    location ~* \.(sh|ps1)$ {
        expires 1h;
        add_header Cache-Control "public";
    }

    # Cache HTML for 1 hour
    location ~* \.html$ {
        expires 1h;
        add_header Cache-Control "public";
    }

    # Cache markdown for 1 hour
    location ~* \.md$ {
        expires 1h;
        add_header Cache-Control "public";
    }

    # Gzip compression
    gzip on;
    gzip_types text/plain text/html text/css application/json application/javascript;
    gzip_min_length 1000;

    # Security headers
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;

    # Logging
    access_log /var/log/nginx/releases.access.log;
    error_log /var/log/nginx/releases.error.log;
}
NGINX_CONFIG

echo "✓ Nginx config created"
echo ""

# Enable site
echo "🔗 Enabling Nginx site..."
if [ -L /etc/nginx/sites-enabled/$DOMAIN ]; then
    rm /etc/nginx/sites-enabled/$DOMAIN
fi
ln -s /etc/nginx/sites-available/$DOMAIN /etc/nginx/sites-enabled/$DOMAIN

# Test Nginx config
echo "✓ Testing Nginx configuration..."
nginx -t

# Reload Nginx
echo "🔄 Reloading Nginx..."
systemctl reload nginx

echo ""
echo "✅ VPS Setup Complete!"
echo ""
echo "Files location: $RELEASES_DIR"
echo "Nginx config: /etc/nginx/sites-available/$DOMAIN"
echo ""
echo "Test it:"
echo "  curl http://releases.savannahcloud.com/index.html"
echo ""
echo "Install Console:"
echo "  curl -sL https://releases.savannahcloud.com/install-from-source.sh | bash"
echo ""
