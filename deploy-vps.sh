#!/bin/bash
set -e

echo "=== Deploying to VPS ==="

# Add SSH key
mkdir -p ~/.ssh
echo "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIHHsKpm6BW0QM56K6z6y+aBpH3D7LzGWOwWt25d8wm/i allan-windows-dev" >> ~/.ssh/authorized_keys
chmod 700 ~/.ssh
chmod 600 ~/.ssh/authorized_keys

# Go to project directory
cd /opt/riftcloud

# Pull latest code
git remote set-url origin git@github.com:Mbuthia71/distributed-task-queue.git
git pull origin master

# Rebuild console frontend
docker compose down
docker compose build console
docker compose up -d

# Update nginx config
cat > /etc/nginx/sites-available/console.savannahcloud.com << 'EOF'
server {
    listen 80;
    server_name console.savannahcloud.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 86400;
    }

    location /api/ {
        proxy_pass http://localhost:8080/;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 86400;
    }
}
EOF

# Reload nginx
sudo systemctl reload nginx

echo "=== Deployment complete ==="
