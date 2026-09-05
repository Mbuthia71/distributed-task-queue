#!/bin/bash

# Savannah Cloud Deployment Script
# Commits changes to GitHub and deploys to VPS

set -e

echo "🚀 Starting Savannah Cloud deployment..."

# Git configuration
REPO_URL="https://github.com/Mbuthia71/distributed-task-queue.git"
BRANCH="master"
COMMIT_MSG="Update frontend with Savannah Cloud features"

# VPS configuration
VPS_HOST="178.105.152.34"
VPS_USER="root"
VPS_DIR="/opt/riftcloud"

# GitHub PAT (replace with your actual token)
GITHUB_TOKEN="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"

# Step 1: Commit and push to GitHub
echo "📝 Committing changes to GitHub..."
cd /c/Users/Administrator/distributed-task-queue

# Add all changes
git add .

# Commit
git commit -m "$COMMIT_MSG" || echo "No changes to commit"

# Push using PAT
git push https://${GITHUB_TOKEN}@github.com/Mbuthia71/distributed-task-queue.git $BRANCH

echo "✅ Changes pushed to GitHub"

# Step 2: Deploy to VPS
echo "🌐 Deploying to VPS..."
ssh ${VPS_USER}@${VPS_HOST} << 'EOF'
cd /opt/riftcloud

# Pull latest changes
echo "Pulling latest changes..."
git pull origin main

# Rebuild and restart containers
echo "Rebuilding containers..."
docker compose down
docker compose build
docker compose up -d

echo "✅ Deployment complete"
EOF

echo "🎉 Deployment completed successfully!"
