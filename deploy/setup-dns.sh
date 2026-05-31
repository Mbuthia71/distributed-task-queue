#!/bin/bash
# Setup DNS Records for Savannah Cloud
# This script uses Cloudflare API to add DNS records
# Usage: bash setup-dns.sh

set -e

# Cloudflare credentials (from environment or hardcoded)
CLOUDFLARE_API_TOKEN="${CLOUDFLARE_API_TOKEN:-cfut_uMIGYGFKJFFPRzHNjTp5ob04hPGfuY0Vkv3ZNztsa3bbd03a}"
CLOUDFLARE_ACCOUNT_ID="${CLOUDFLARE_ACCOUNT_ID:-06b7f4ec4f231ca86960e587a5f5fed1}"
ZONE_ID="${ZONE_ID:-}" # Will be fetched automatically

DOMAIN="savannahcloud.com"
RELEASES_SUBDOMAIN="releases.savannahcloud.com"
VPS_IP="178.105.152.34"

echo "╔════════════════════════════════════════════════════════════════╗"
echo "║     Setting up DNS Records for Savannah Cloud                 ║"
echo "╚════════════════════════════════════════════════════════════════╝"
echo ""

# Check if curl is installed
if ! command -v curl &> /dev/null; then
    echo "❌ curl is required but not installed"
    exit 1
fi

# Get Zone ID if not provided
if [ -z "$ZONE_ID" ]; then
    echo "🔍 Fetching Zone ID for $DOMAIN..."
    ZONE_ID=$(curl -s -X GET "https://api.cloudflare.com/client/v4/zones?name=$DOMAIN" \
        -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" \
        -H "Content-Type: application/json" | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)
    
    if [ -z "$ZONE_ID" ]; then
        echo "❌ Could not find Zone ID for $DOMAIN"
        exit 1
    fi
fi

echo "✓ Zone ID: $ZONE_ID"
echo ""

# Function to add DNS record
add_dns_record() {
    local name=$1
    local type=$2
    local content=$3
    local ttl=${4:-3600}
    local proxied=${5:-false}
    
    echo "📝 Adding DNS record: $name ($type)"
    
    RESPONSE=$(curl -s -X POST "https://api.cloudflare.com/client/v4/zones/$ZONE_ID/dns_records" \
        -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" \
        -H "Content-Type: application/json" \
        -d "{
            \"type\": \"$type\",
            \"name\": \"$name\",
            \"content\": \"$content\",
            \"ttl\": $ttl,
            \"proxied\": $proxied
        }")
    
    # Check if successful
    if echo "$RESPONSE" | grep -q '"success":true'; then
        echo "✓ Added: $name"
    else
        echo "⚠️  Response: $RESPONSE"
    fi
}

# Function to add or update DNS record
upsert_dns_record() {
    local name=$1
    local type=$2
    local content=$3
    local ttl=${4:-3600}
    local proxied=${5:-false}
    
    echo "🔄 Upserting DNS record: $name ($type)"
    
    # First, try to get existing record
    EXISTING=$(curl -s -X GET "https://api.cloudflare.com/client/v4/zones/$ZONE_ID/dns_records?name=$name&type=$type" \
        -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" \
        -H "Content-Type: application/json")
    
    RECORD_ID=$(echo "$EXISTING" | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)
    
    if [ -n "$RECORD_ID" ]; then
        # Update existing record
        echo "  Updating existing record..."
        RESPONSE=$(curl -s -X PUT "https://api.cloudflare.com/client/v4/zones/$ZONE_ID/dns_records/$RECORD_ID" \
            -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" \
            -H "Content-Type: application/json" \
            -d "{
                \"type\": \"$type\",
                \"name\": \"$name\",
                \"content\": \"$content\",
                \"ttl\": $ttl,
                \"proxied\": $proxied
            }")
    else
        # Create new record
        echo "  Creating new record..."
        RESPONSE=$(curl -s -X POST "https://api.cloudflare.com/client/v4/zones/$ZONE_ID/dns_records" \
            -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" \
            -H "Content-Type: application/json" \
            -d "{
                \"type\": \"$type\",
                \"name\": \"$name\",
                \"content\": \"$content\",
                \"ttl\": $ttl,
                \"proxied\": $proxied
            }")
    fi
    
    if echo "$RESPONSE" | grep -q '"success":true'; then
        echo "✓ Upserted: $name"
    else
        echo "⚠️  Response: $RESPONSE"
    fi
}

echo "Adding DNS records..."
echo ""

# Add releases subdomain A record
upsert_dns_record "$RELEASES_SUBDOMAIN" "A" "$VPS_IP" 3600 false

# Add nameserver records (if using PowerDNS)
# upsert_dns_record "ns1.$DOMAIN" "A" "$VPS_IP" 3600 false
# upsert_dns_record "ns2.$DOMAIN" "A" "$VPS_IP" 3600 false

echo ""
echo "✅ DNS Records Setup Complete!"
echo ""
echo "Records added:"
echo "  • $RELEASES_SUBDOMAIN → $VPS_IP"
echo ""
echo "Next steps:"
echo "  1. Wait 5-10 minutes for DNS to propagate"
echo "  2. Test: curl https://$RELEASES_SUBDOMAIN/index.html"
echo "  3. Run VPS setup: bash deploy/setup-releases.sh"
echo ""
