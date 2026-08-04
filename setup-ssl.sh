#!/bin/bash
# SSL Certificate Setup Script for Savannah Cloud
# This script uses certbot to obtain Let's Encrypt certificates for custom domains
# For MVP, this is a manual process that can be automated later

set -e

DOMAIN=$1
if [ -z "$DOMAIN" ]; then
    echo "Usage: $0 <domain>"
    echo "Example: $0 app.example.com"
    exit 1
fi

EMAIL=${CERTBOT_EMAIL:-"admin@savannahcloud.com"}

echo "Obtaining SSL certificate for $DOMAIN..."

# Use certbot standalone mode (doesn't require nginx running on 443)
certbot certonly --standalone \
    --non-interactive \
    --agree-tos \
    --email $EMAIL \
    -d $DOMAIN \
    --preferred-challenges http

if [ $? -eq 0 ]; then
    echo "Certificate obtained successfully!"
    echo "Certificate files:"
    echo "  /etc/letsencrypt/live/$DOMAIN/fullchain.pem"
    echo "  /etc/letsencrypt/live/$DOMAIN/privkey.pem"
    
    # Reload nginx to pick up new certificate
    systemctl reload nginx
    echo "Nginx reloaded"
else
    echo "Failed to obtain certificate"
    exit 1
fi
