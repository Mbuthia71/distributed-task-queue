# Setup Savannah Cloud Console Releases Subdomain
# PowerShell script to configure DNS and VPS

$CloudflareToken = "cfut_uMIGYGFKJFFPRzHNjTp5ob04hPGfuY0Vkv3ZNztsa3bbd03a"
$ZoneId = "5afe4e2d6c709c3dc51d009442029d0b"
$Domain = "savannahcloud.com"
$Subdomain = "releases.savannahcloud.com"
$VpsIp = "178.105.152.34"
$VpsUser = "root"
$VpsHost = "178.105.152.34"
$SshKey = "C:\Users\Administrator\.ssh\id_ed25519"

Write-Host "╔════════════════════════════════════════════════════════════════╗" -ForegroundColor Magenta
Write-Host "║     Setting up releases.savannahcloud.com                      ║" -ForegroundColor Magenta
Write-Host "╚════════════════════════════════════════════════════════════════╝" -ForegroundColor Magenta
Write-Host ""

# Step 1: Add DNS Record
Write-Host "Step 1: Adding DNS Record to Cloudflare..." -ForegroundColor Cyan
Write-Host "  Domain: $Subdomain" -ForegroundColor White
Write-Host "  IP: $VpsIp" -ForegroundColor White
Write-Host "  TTL: 60 seconds" -ForegroundColor White
Write-Host ""

$DnsBody = @{
    type = "A"
    name = $Subdomain
    content = $VpsIp
    ttl = 60
    proxied = $false
} | ConvertTo-Json

$Headers = @{
    "Authorization" = "Bearer $CloudflareToken"
    "Content-Type" = "application/json"
}

try {
    $Response = Invoke-WebRequest -Uri "https://api.cloudflare.com/client/v4/zones/$ZoneId/dns_records" `
        -Method POST `
        -Headers $Headers `
        -Body $DnsBody `
        -ErrorAction Stop
    
    $Result = $Response.Content | ConvertFrom-Json
    
    if ($Result.success) {
        Write-Host "✅ DNS Record Added Successfully!" -ForegroundColor Green
        Write-Host "   Record ID: $($Result.result.id)" -ForegroundColor Green
    } else {
        Write-Host "❌ Failed to add DNS record" -ForegroundColor Red
        Write-Host "   Error: $($Result.errors[0].message)" -ForegroundColor Red
        exit 1
    }
} catch {
    Write-Host "❌ Error adding DNS record: $_" -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Host "Step 2: Setting up VPS..." -ForegroundColor Cyan
Write-Host "  Host: $VpsHost" -ForegroundColor White
Write-Host "  Creating /var/www/releases.savannahcloud.com" -ForegroundColor White
Write-Host ""

# Step 2: Setup VPS via SSH
Write-Host "Connecting to VPS..." -ForegroundColor Yellow

$SshCommands = @(
    "mkdir -p /var/www/releases.savannahcloud.com",
    "cd /var/www/releases.savannahcloud.com",
    "curl -sL https://raw.githubusercontent.com/Mbuthia71/distributed-task-queue/master/releases/index.html -o index.html",
    "curl -sL https://raw.githubusercontent.com/Mbuthia71/distributed-task-queue/master/releases/install-from-source.sh -o install-from-source.sh",
    "chmod +x install-from-source.sh",
    "cat > /etc/nginx/sites-available/releases.savannahcloud.com << 'EOF'
server {
    listen 80;
    server_name releases.savannahcloud.com;
    root /var/www/releases.savannahcloud.com;
    index index.html;
    
    location ~* \.(sh|html|json)$ {
        expires 1h;
        add_header Cache-Control `"public`";
    }
    
    gzip on;
    gzip_types text/plain text/html application/json;
}
EOF",
    "ln -sf /etc/nginx/sites-available/releases.savannahcloud.com /etc/nginx/sites-enabled/",
    "nginx -t",
    "systemctl reload nginx",
    "echo '✅ VPS Setup Complete!'"
)

$FullCommand = $SshCommands -join "; "

try {
    $SshOutput = ssh -i $SshKey -o IdentitiesOnly=yes -o StrictHostKeyChecking=no "$VpsUser@$VpsHost" $FullCommand 2>&1
    
    Write-Host $SshOutput -ForegroundColor Green
    
    if ($LASTEXITCODE -eq 0) {
        Write-Host ""
        Write-Host "✅ VPS Setup Successful!" -ForegroundColor Green
    } else {
        Write-Host ""
        Write-Host "⚠️  VPS setup completed with exit code: $LASTEXITCODE" -ForegroundColor Yellow
    }
} catch {
    Write-Host "❌ Error setting up VPS: $_" -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Host "╔════════════════════════════════════════════════════════════════╗" -ForegroundColor Green
Write-Host "║     Setup Complete!                                            ║" -ForegroundColor Green
Write-Host "╚════════════════════════════════════════════════════════════════╝" -ForegroundColor Green
Write-Host ""
Write-Host "Next steps:" -ForegroundColor Cyan
Write-Host "  1. Wait 1-2 minutes for DNS to propagate" -ForegroundColor White
Write-Host "  2. Test the download page:" -ForegroundColor White
Write-Host "     curl https://releases.savannahcloud.com/index.html" -ForegroundColor Yellow
Write-Host "  3. Install Savannah Cloud Console:" -ForegroundColor White
Write-Host "     curl -sL https://releases.savannahcloud.com/install-from-source.sh | bash" -ForegroundColor Yellow
Write-Host ""
