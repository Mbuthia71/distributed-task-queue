# Savannah Cloud Console Installer for Windows
# Usage: iwr https://releases.savannahcloud.com/install.ps1 | iex

$Version = "1.0.0"
$ReleaseUrl = "https://releases.savannahcloud.com"
$InstallDir = "C:\Program Files\Savannah"

Write-Host @"
╔════════════════════════════════════════════════════════════════╗
║     Savannah Cloud Console Installer v$Version                 ║
╚════════════════════════════════════════════════════════════════╝
"@ -ForegroundColor Magenta

# Detect architecture
$Arch = if ([Environment]::Is64BitOperatingSystem) { "amd64" } else { "386" }
Write-Host "Detected: Windows/$Arch" -ForegroundColor Cyan

# Determine binary name
$BinaryName = "savannah-console-windows-$Arch.exe"
$DownloadUrl = "$ReleaseUrl/$BinaryName"

Write-Host "Downloading from: $DownloadUrl" -ForegroundColor Cyan
Write-Host ""

# Create temp directory
$TempDir = New-TemporaryFile | ForEach-Object { Remove-Item $_; New-Item -ItemType Directory -Path $_ }

try {
    # Download binary
    Write-Host "⬇️  Downloading savannah-console..." -ForegroundColor Yellow
    $ProgressPreference = 'SilentlyContinue'
    Invoke-WebRequest -Uri $DownloadUrl -OutFile "$TempDir\$BinaryName"
    
    # Verify binary works
    Write-Host "✓ Verifying binary..." -ForegroundColor Green
    & "$TempDir\$BinaryName" version | Out-Null
    if ($LASTEXITCODE -ne 0) {
        Write-Host "❌ Downloaded binary failed verification" -ForegroundColor Red
        exit 1
    }
    
    # Create install directory if it doesn't exist
    if (-not (Test-Path $InstallDir)) {
        Write-Host "📁 Creating install directory..." -ForegroundColor Yellow
        New-Item -ItemType Directory -Path $InstallDir -Force | Out-Null
    }
    
    # Install binary
    Write-Host "📦 Installing to $InstallDir..." -ForegroundColor Yellow
    Copy-Item "$TempDir\$BinaryName" "$InstallDir\savannah-console.exe" -Force
    
    # Add to PATH if not already there
    $PathEnv = [Environment]::GetEnvironmentVariable("Path", "User")
    if ($PathEnv -notlike "*$InstallDir*") {
        Write-Host "🔧 Adding to PATH..." -ForegroundColor Yellow
        [Environment]::SetEnvironmentVariable(
            "Path",
            "$PathEnv;$InstallDir",
            "User"
        )
        $env:Path += ";$InstallDir"
    }
    
    # Verify installation
    Write-Host ""
    if (Get-Command savannah-console -ErrorAction SilentlyContinue) {
        Write-Host "✅ Installation successful!" -ForegroundColor Green
        Write-Host ""
        Write-Host "Next steps:" -ForegroundColor Cyan
        Write-Host "  1. Set your API key:" -ForegroundColor White
        Write-Host '     $env:SAVANNAH_API_KEY = "rtq_your_key_here"' -ForegroundColor Green
        Write-Host ""
        Write-Host "  2. Start the console:" -ForegroundColor White
        Write-Host "     savannah-console" -ForegroundColor Green
        Write-Host ""
        Write-Host "  3. Get help:" -ForegroundColor White
        Write-Host "     savannah-console help" -ForegroundColor Green
        Write-Host ""
    } else {
        Write-Host "❌ Installation failed. savannah-console not found in PATH" -ForegroundColor Red
        Write-Host "Try restarting PowerShell or manually adding $InstallDir to your PATH" -ForegroundColor Yellow
        exit 1
    }
} finally {
    # Cleanup
    Remove-Item $TempDir -Recurse -Force -ErrorAction SilentlyContinue
}
