#!/bin/bash
# ─────────────────────────────────────────────────────────────────
# Savannah Cloud — One-shot VPS deploy script
# Run on the Hetzner server:
#   curl -sL https://raw.githubusercontent.com/Mbuthia71/distributed-task-queue/master/deploy/deploy-vps.sh | bash
# ─────────────────────────────────────────────────────────────────
set -e

REPO="https://github.com/Mbuthia71/distributed-task-queue.git"
APP_DIR="/opt/riftcloud"
SERVER_IP=$(curl -s ifconfig.me 2>/dev/null || echo "178.105.152.34")

echo "============================================"
echo " Savannah Cloud — VPS Deployment"
echo " Server IP: $SERVER_IP"
echo "============================================"

# ── 1. Install Docker if missing ──────────────────────────────
if ! command -v docker &>/dev/null; then
  echo "[1/5] Installing Docker..."
  apt-get update -qq
  apt-get install -y -qq ca-certificates curl gnupg lsb-release git
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg | \
    gpg --dearmor -o /etc/apt/keyrings/docker.gpg
  chmod a+r /etc/apt/keyrings/docker.gpg
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] \
    https://download.docker.com/linux/ubuntu $(lsb_release -cs) stable" | \
    tee /etc/apt/sources.list.d/docker.list > /dev/null
  apt-get update -qq
  apt-get install -y -qq docker-ce docker-ce-cli containerd.io docker-compose-plugin
  systemctl enable docker
  systemctl start docker
  echo "[1/5] Docker installed ✓"
else
  echo "[1/5] Docker already installed ✓"
fi

# ── 2. Clone / update the repo ───────────────────────────────
if [ ! -d "$APP_DIR" ]; then
  echo "[2/5] Cloning repository..."
  git clone "$REPO" "$APP_DIR"
else
  echo "[2/5] Updating repository..."
  cd "$APP_DIR" && git pull origin master
fi
cd "$APP_DIR"
echo "[2/5] Repo ready ✓"

# ── 3. Write environment file ────────────────────────────────
echo "[3/5] Writing .env..."
JWT_SECRET=$(openssl rand -hex 32)

# Preserve existing .env values if file exists
if [ -f "$APP_DIR/.env" ]; then
  # Keep existing JWT_SECRET and RESEND_API_KEY if already set
  EXISTING_JWT=$(grep "^JWT_SECRET=" "$APP_DIR/.env" | cut -d= -f2)
  EXISTING_RESEND=$(grep "^RESEND_API_KEY=" "$APP_DIR/.env" | cut -d= -f2)
  [ -n "$EXISTING_JWT" ] && JWT_SECRET="$EXISTING_JWT"
  [ -n "$EXISTING_RESEND" ] && RESEND_API_KEY="$EXISTING_RESEND"
fi

cat > "$APP_DIR/.env" <<EOF
JWT_SECRET=${JWT_SECRET}
RESEND_API_KEY=${RESEND_API_KEY:-}
EMAIL_FROM=Savannah Cloud <onboarding@resend.dev>
APP_URL=http://${SERVER_IP}:8080
GITHUB_WEBHOOK_SECRET=${GITHUB_WEBHOOK_SECRET:-}
GITHUB_TOKEN=${GITHUB_TOKEN:-}
EOF

echo "[3/5] .env written ✓"

# ── 4. Update docker-compose APP_URL ─────────────────────────
sed -i "s|APP_URL.*|APP_URL: \"http://${SERVER_IP}:8080\"|" "$APP_DIR/docker-compose.yml" 2>/dev/null || true

# ── 5. Build and start containers ────────────────────────────
echo "[4/5] Building and starting containers (this takes ~5 mins first run)..."
cd "$APP_DIR"
docker compose --env-file .env up -d --build

echo "[5/5] Waiting for health check..."
sleep 10
STATUS=$(curl -sf "http://localhost:8080/health" 2>/dev/null | grep -o '"status":"ok"' || echo "")

echo ""
echo "============================================"
if [ -n "$STATUS" ]; then
  echo " ✅  Savannah Cloud is LIVE!"
  echo ""
  echo " API:       http://${SERVER_IP}:8080"
  echo " Health:    http://${SERVER_IP}:8080/health"
  echo " Metrics:   http://${SERVER_IP}:8080/metrics"
  echo ""
  echo " Next steps:"
  echo "   1. Add your Resend API key:"
  echo "      echo 'RESEND_API_KEY=re_xxxx' >> $APP_DIR/.env"
  echo "      docker compose --env-file $APP_DIR/.env up -d"
  echo ""
  echo "   2. Register your first account:"
  echo "      curl -X POST http://${SERVER_IP}:8080/auth/register \\"
  echo "        -H 'Content-Type: application/json' \\"
  echo "        -d '{\"org_name\":\"My Org\",\"email\":\"you@example.com\",\"password\":\"yourpassword\"}'"
else
  echo " ⚠️   API not responding yet. Check logs:"
  echo "      docker compose logs -f app"
fi
echo "============================================"
