# Savannah Cloud Console - Release Deployment Guide

Complete guide to deploy the release system and make the Console downloadable at `releases.savannahcloud.com`.

## Overview

The release system consists of:
1. **Build System** — Cross-platform binary compilation
2. **Download Page** — Beautiful HTML landing page
3. **Install Scripts** — Automated installation for all platforms
4. **GitHub Actions** — Automatic releases on tag push
5. **Release Server** — Hosts binaries and download page

## Step 1: Build Release Binaries

### Local Build

```bash
cd cmd/console
chmod +x build.sh
./build.sh
```

This creates binaries in the `releases/` directory:
- `savannah-console-linux-amd64`
- `savannah-console-linux-arm64`
- `savannah-console-darwin-amd64` (Intel Mac)
- `savannah-console-darwin-arm64` (Apple Silicon)
- `savannah-console-windows-amd64.exe`
- `savannah-console-windows-arm64.exe`
- `SHA256SUMS` (checksums file)

### Automated Build with GitHub Actions

1. **Tag a release:**
   ```bash
   git tag v1.0.0
   git push origin v1.0.0
   ```

2. **GitHub Actions automatically:**
   - Builds all binaries
   - Creates GitHub Release
   - Uploads artifacts
   - (Optional) Deploys to releases.savannahcloud.com

## Step 2: Set Up releases.savannahcloud.com

### Option A: AWS S3 + CloudFront (Recommended)

**1. Create S3 bucket:**
```bash
aws s3 mb s3://releases.savannahcloud.com --region us-east-1
```

**2. Enable static website hosting:**
```bash
aws s3api put-bucket-website \
  --bucket releases.savannahcloud.com \
  --website-configuration file://website-config.json
```

**website-config.json:**
```json
{
  "IndexDocument": {
    "Suffix": "index.html"
  },
  "ErrorDocument": {
    "Key": "index.html"
  }
}
```

**3. Upload files:**
```bash
aws s3 sync releases/ s3://releases.savannahcloud.com/ \
  --acl public-read \
  --cache-control "max-age=3600"
```

**4. Create CloudFront distribution:**
- Origin: `releases.savannahcloud.com.s3.amazonaws.com`
- Viewer Protocol Policy: Redirect HTTP to HTTPS
- Default Root Object: `index.html`

**5. Point DNS to CloudFront:**
```
releases.savannahcloud.com CNAME d123.cloudfront.net
```

### Option B: Self-Hosted (VPS)

**1. Create releases directory on VPS:**
```bash
ssh root@your-vps
mkdir -p /var/www/releases.savannahcloud.com
cd /var/www/releases.savannahcloud.com
```

**2. Set up Nginx:**
```nginx
server {
    listen 80;
    listen 443 ssl http2;
    server_name releases.savannahcloud.com;

    ssl_certificate /etc/letsencrypt/live/releases.savannahcloud.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/releases.savannahcloud.com/privkey.pem;

    root /var/www/releases.savannahcloud.com;
    index index.html;

    # Cache headers for binaries
    location ~* \.(exe|tar\.gz|zip)$ {
        expires 30d;
        add_header Cache-Control "public, immutable";
    }

    # Cache headers for checksums
    location ~* SHA256SUMS {
        expires 1h;
        add_header Cache-Control "public";
    }

    # Gzip compression
    gzip on;
    gzip_types text/plain text/html application/json;
}
```

**3. Set up SSL with Let's Encrypt:**
```bash
certbot certonly --standalone -d releases.savannahcloud.com
```

**4. Deploy releases:**
```bash
# From your local machine
scp -r releases/* root@your-vps:/var/www/releases.savannahcloud.com/
```

### Option C: GitHub Pages

**1. Create `gh-pages` branch:**
```bash
git checkout --orphan gh-pages
git rm -rf .
cp -r releases/* .
git add .
git commit -m "Release v1.0.0"
git push origin gh-pages
```

**2. Configure GitHub Pages:**
- Go to repo Settings → Pages
- Source: `gh-pages` branch
- Custom domain: `releases.savannahcloud.com`

**3. Point DNS:**
```
releases.savannahcloud.com CNAME mbuthia71.github.io
```

## Step 3: Automate Releases with GitHub Actions

The `.github/workflows/release.yml` file automatically:
1. Builds binaries when you push a tag
2. Creates a GitHub Release
3. Uploads artifacts

**To create a release:**
```bash
git tag v1.0.1
git push origin v1.0.1
```

**To deploy to your server:**
Update `.github/workflows/release.yml` with your deployment command:

```yaml
- name: Deploy to releases.savannahcloud.com
  run: |
    mkdir -p ~/.ssh
    echo "${{ secrets.DEPLOY_KEY }}" > ~/.ssh/id_ed25519
    chmod 600 ~/.ssh/id_ed25519
    ssh-keyscan -H releases.savannahcloud.com >> ~/.ssh/known_hosts
    scp -r releases/* deploy@releases.savannahcloud.com:/var/www/releases.savannahcloud.com/
```

Add GitHub Secrets:
- `DEPLOY_KEY` — SSH private key for your server

## Step 4: Configure DNS

Point your domain to the release server:

**For S3 + CloudFront:**
```
releases.savannahcloud.com CNAME d123.cloudfront.net
```

**For VPS:**
```
releases.savannahcloud.com A your-vps-ip
```

**For GitHub Pages:**
```
releases.savannahcloud.com CNAME mbuthia71.github.io
```

## Step 5: Test Installation Scripts

### Test curl install (macOS/Linux):
```bash
# Test locally
bash releases/install.sh

# Or test from URL
curl -sL https://releases.savannahcloud.com/install.sh | bash
```

### Test PowerShell install (Windows):
```powershell
# Test locally
powershell -ExecutionPolicy Bypass -File releases/install.ps1

# Or test from URL
iwr https://releases.savannahcloud.com/install.ps1 | iex
```

## Step 6: Monitor & Update

### Check download stats:
```bash
# S3
aws s3api get-object-tagging \
  --bucket releases.savannahcloud.com \
  --key savannah-console-linux-amd64

# CloudFront
aws cloudfront get-distribution-statistics \
  --id YOUR_DISTRIBUTION_ID
```

### Update binaries:
```bash
# Build new version
cd cmd/console
./build.sh

# Upload to S3
aws s3 sync releases/ s3://releases.savannahcloud.com/

# Or deploy to VPS
scp -r releases/* root@your-vps:/var/www/releases.savannahcloud.com/
```

## Troubleshooting

### Install script fails
1. Check binary exists: `curl -I https://releases.savannahcloud.com/savannah-console-linux-amd64`
2. Verify checksums: `curl https://releases.savannahcloud.com/SHA256SUMS`
3. Test binary directly: `curl -o test && chmod +x test && ./test version`

### Download page not loading
1. Check S3/VPS is accessible
2. Verify DNS points to correct server
3. Check SSL certificate is valid
4. Ensure `index.html` exists in root

### Binary won't run
1. Verify architecture matches: `uname -m`
2. Check binary is executable: `chmod +x savannah-console`
3. Verify binary works: `./savannah-console version`

## Performance Optimization

### Enable caching:
```bash
# S3 lifecycle policy
aws s3api put-bucket-lifecycle-configuration \
  --bucket releases.savannahcloud.com \
  --lifecycle-configuration file://lifecycle.json
```

**lifecycle.json:**
```json
{
  "Rules": [{
    "Id": "CacheBinaries",
    "Status": "Enabled",
    "Filter": {"Prefix": ""},
    "Expiration": {"Days": 365},
    "NoncurrentVersionExpiration": {"NoncurrentDays": 30}
  }]
}
```

### Enable compression:
```bash
# For Nginx
gzip on;
gzip_types application/octet-stream;
gzip_min_length 1000;
```

### Use CDN:
- CloudFront (AWS)
- Cloudflare (Free tier available)
- Fastly

## Security

### Verify binary integrity:
```bash
# Download and verify
curl -O https://releases.savannahcloud.com/savannah-console-linux-amd64
curl -O https://releases.savannahcloud.com/SHA256SUMS
sha256sum -c SHA256SUMS
```

### Sign releases (optional):
```bash
# Generate GPG key
gpg --gen-key

# Sign binary
gpg --detach-sign savannah-console-linux-amd64

# Verify signature
gpg --verify savannah-console-linux-amd64.sig
```

## Marketing

### Announce release:
1. **Twitter/X:** "🎉 Savannah Cloud Console v1.0.0 is live! First CLI engine in Kenya. Download now: releases.savannahcloud.com"
2. **GitHub:** Create release with notes
3. **Website:** Update download page
4. **Email:** Notify users

### Track downloads:
- S3: CloudWatch metrics
- VPS: Nginx logs
- CloudFront: Distribution statistics

## Next Steps

1. ✅ Build binaries locally
2. ✅ Test install scripts
3. Choose hosting option (S3, VPS, or GitHub Pages)
4. Set up DNS
5. Deploy files
6. Test from different machines
7. Announce release
8. Monitor downloads

---

**Questions?** See [releases/README.md](releases/README.md) or [cmd/console/README.md](cmd/console/README.md)
