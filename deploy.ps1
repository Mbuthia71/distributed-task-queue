# Savannah Cloud Deployment Script
# Commits changes to GitHub and deploys to VPS

$ErrorActionPreference = "Stop"

Write-Host "Starting Savannah Cloud deployment..." -ForegroundColor Green

# Git configuration
$REPO_URL = "https://github.com/Mbuthia71/distributed-task-queue.git"
$BRANCH = "master"
$COMMIT_MSG = "Update frontend with Savannah Cloud features"

# VPS configuration
$VPS_HOST = "178.105.152.34"
$VPS_USER = "root"
$VPS_DIR = "/opt/riftcloud"

# GitHub PAT
$GITHUB_TOKEN = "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"

# Step 1: Commit and push to GitHub
Write-Host "Committing changes to GitHub..." -ForegroundColor Yellow
Set-Location "C:\Users\Administrator\distributed-task-queue"

# Add all changes
git add .

# Commit
try {
    git commit -m $COMMIT_MSG
    Write-Host "Changes committed" -ForegroundColor Green
} catch {
    Write-Host "No changes to commit" -ForegroundColor Yellow
}

# Push using PAT
$AUTH_URL = $REPO_URL -replace "https://", "https://${GITHUB_TOKEN}@"
git push $AUTH_URL $BRANCH

Write-Host "Changes pushed to GitHub" -ForegroundColor Green

# Step 2: Deploy to VPS
Write-Host "Deploying to VPS..." -ForegroundColor Yellow

$SSH_COMMAND = @"
cd $VPS_DIR
echo "Pulling latest changes..."
git pull origin master
echo "Rebuilding containers..."
docker compose down
docker compose build
docker compose up -d
echo "Deployment complete"
"@

# Execute SSH command
ssh ${VPS_USER}@${VPS_HOST} $SSH_COMMAND

Write-Host "Deployment completed successfully!" -ForegroundColor Green
