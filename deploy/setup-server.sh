#!/bin/bash
# ============================================================
# RiftCloud — Hetzner VPS Bootstrap Script
# Run as root on a fresh Ubuntu 24.04 server:
#   curl -sL https://raw.githubusercontent.com/Mbuthia71/distributed-task-queue/master/deploy/setup-server.sh | bash
# ============================================================
set -e

echo "==> Installing Docker..."
apt-get update -qq
apt-get install -y ca-certificates curl gnupg
install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | gpg --dearmor -o /etc/apt/keyrings/docker.gpg
chmod a+r /etc/apt/keyrings/docker.gpg
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] \
  https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" \
  > /etc/apt/sources.list.d/docker.list
apt-get update -qq
apt-get install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin
systemctl enable docker
systemctl start docker
echo "==> Docker installed: $(docker --version)"

echo "==> Cloning repo..."
cd /opt
git clone https://github.com/Mbuthia71/distributed-task-queue.git riftcloud
cd riftcloud

echo "==> Writing .env file..."
cat > .env <<EOF
JWT_SECRET=$(openssl rand -hex 32)
GITHUB_WEBHOOK_SECRET=
GITHUB_TOKEN=
EOF
echo "==> .env written (JWT_SECRET auto-generated)"

echo "==> Starting stack..."
docker compose up -d --build

echo ""
echo "============================================================"
echo "  Stack is running!"
echo "  API:  http://$(curl -s ifconfig.me):8080/health"
echo "============================================================"
echo ""
echo "Next: point your domain DNS A record to $(curl -s ifconfig.me)"
echo "Then run: bash /opt/riftcloud/deploy/setup-ssl.sh yourdomain.com"
