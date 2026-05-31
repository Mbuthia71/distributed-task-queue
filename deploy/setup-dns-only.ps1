# Setup DNS Record for Savannah Cloud Console Releases
# PowerShell script to add DNS record via Cloudflare API

$CloudflareToken = "cfut_uMIGYGFKJFFPRzHNjTp5ob04hPGfuY0Vkv3ZNztsa3bbd03a"
$ZoneId = "5afe4e2d6c709c3dc51d009442029d0b"
$Subdomain = "releases.savannahcloud.com"
$VpsIp = "178.105.152.34"

Write-Host "╔════════════════════════════════════════════════════════════════╗" -ForegroundColor Magenta
Write-Host "║     Adding DNS Record to Cloudflare                           ║" -ForegroundColor Magenta
Write-Host "╚════════════════════════════════════════════════════════════════╝" -ForegroundColor Magenta
Write-Host ""
Write-Host "Domain: $Subdomain" -ForegroundColor Cyan
Write-Host "IP: $VpsIp" -ForegroundColor Cyan
Write-Host "TTL: 60 seconds" -ForegroundColor Cyan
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
    Write-Host "Sending request to Cloudflare API..." -ForegroundColor Yellow
    
    $Response = Invoke-WebRequest -Uri "https://api.cloudflare.com/client/v4/zones/$ZoneId/dns_records" `
        -Method POST `
        -Headers $Headers `
        -Body $DnsBody `
        -ErrorAction Stop
    
    $Result = $Response.Content | ConvertFrom-Json
    
    if ($Result.success) {
        Write-Host ""
        Write-Host "✅ DNS Record Added Successfully!" -ForegroundColor Green
        Write-Host ""
        Write-Host "Details:" -ForegroundColor Cyan
        Write-Host "  Record ID: $($Result.result.id)" -ForegroundColor White
        Write-Host "  Name: $($Result.result.name)" -ForegroundColor White
        Write-Host "  Type: $($Result.result.type)" -ForegroundColor White
        Write-Host "  Content: $($Result.result.content)" -ForegroundColor White
        Write-Host "  TTL: $($Result.result.ttl)" -ForegroundColor White
        Write-Host ""
    } else {
        Write-Host ""
        Write-Host "❌ Failed to add DNS record" -ForegroundColor Red
        Write-Host "Error: $($Result.errors[0].message)" -ForegroundColor Red
        exit 1
    }
} catch {
    Write-Host ""
    Write-Host "❌ Error: $_" -ForegroundColor Red
    exit 1
}

Write-Host "╔════════════════════════════════════════════════════════════════╗" -ForegroundColor Green
Write-Host "║     Next: Setup VPS                                            ║" -ForegroundColor Green
Write-Host "╚════════════════════════════════════════════════════════════════╝" -ForegroundColor Green
Write-Host ""
Write-Host "Run this command on your Linux machine:" -ForegroundColor Cyan
Write-Host ""
Write-Host 'ssh root@178.105.152.34 "mkdir -p /var/www/releases.savannahcloud.com && cd /var/www/releases.savannahcloud.com && curl -sL https://raw.githubusercontent.com/Mbuthia71/distributed-task-queue/master/releases/index.html -o index.html && curl -sL https://raw.githubusercontent.com/Mbuthia71/distributed-task-queue/master/releases/install-from-source.sh -o install-from-source.sh && chmod +x install-from-source.sh && cat > /etc/nginx/sites-available/releases.savannahcloud.com << EOF' -ForegroundColor Yellow
Write-Host 'server {' -ForegroundColor Yellow
Write-Host '    listen 80;' -ForegroundColor Yellow
Write-Host '    server_name releases.savannahcloud.com;' -ForegroundColor Yellow
Write-Host '    root /var/www/releases.savannahcloud.com;' -ForegroundColor Yellow
Write-Host '    index index.html;' -ForegroundColor Yellow
Write-Host '    gzip on;' -ForegroundColor Yellow
Write-Host '    gzip_types text/plain text/html application/json;' -ForegroundColor Yellow
Write-Host '}' -ForegroundColor Yellow
Write-Host 'EOF' -ForegroundColor Yellow
Write-Host 'ln -sf /etc/nginx/sites-available/releases.savannahcloud.com /etc/nginx/sites-enabled/ && nginx -t && systemctl reload nginx && echo "✅ Setup complete!"' -ForegroundColor Yellow
Write-Host ""
Write-Host "Or copy the command from deploy/setup-vps.sh" -ForegroundColor Cyan
Write-Host ""
