# Build Release Binaries

Run this on a Linux/macOS machine to build all binaries for v1.0.0:

```bash
cd cmd/console
chmod +x build.sh
./build.sh
```

This creates:
- `releases/savannah-console-linux-amd64`
- `releases/savannah-console-linux-arm64`
- `releases/savannah-console-darwin-amd64`
- `releases/savannah-console-darwin-arm64`
- `releases/savannah-console-windows-amd64.exe`
- `releases/savannah-console-windows-arm64.exe`
- `releases/SHA256SUMS`

Then upload to GitHub Release v1.0.0:

```bash
# Install gh CLI if needed
# brew install gh (macOS)
# sudo apt install gh (Linux)

gh release create v1.0.0 releases/* --title "Savannah Cloud Console v1.0.0" --notes "First CLI engine in Kenya"
```

Or manually:
1. Go to https://github.com/Mbuthia71/distributed-task-queue/releases
2. Click "Draft a new release"
3. Select tag "v1.0.0"
4. Upload all files from `releases/` directory
5. Publish

## Quick Install After Release

```bash
curl -sL https://raw.githubusercontent.com/Mbuthia71/distributed-task-queue/master/releases/install-github.sh | bash
```
