#!/bin/bash
# Savannah Cloud Console - Install from Source
# Installs Go (if needed) and builds Console from source
# Usage: curl -sL https://raw.githubusercontent.com/Mbuthia71/distributed-task-queue/master/releases/install-from-source.sh | bash

set -e

VERSION="1.0.0"
GO_VERSION="1.21.0"
REPO="Mbuthia71/distributed-task-queue"
INSTALL_DIR="/usr/local/bin"

echo "╔════════════════════════════════════════════════════════════════╗"
echo "║     Savannah Cloud Console Installer v${VERSION}                 ║"
echo "║     Building from source on Linux                             ║"
echo "╚════════════════════════════════════════════════════════════════╝"
echo ""

# Detect Linux distribution
if [ -f /etc/os-release ]; then
    . /etc/os-release
    OS_NAME=$ID
else
    echo "❌ Cannot detect Linux distribution"
    exit 1
fi

echo "Detected: $OS_NAME"
echo ""

# Check if Go is installed
if command -v go &> /dev/null; then
    INSTALLED_GO=$(go version | awk '{print $3}' | sed 's/go//')
    echo "✓ Go is already installed: v$INSTALLED_GO"
else
    echo "⬇️  Installing Go $GO_VERSION..."
    
    # Detect architecture
    ARCH=$(uname -m)
    case "$ARCH" in
        x86_64)
            GO_ARCH="amd64"
            ;;
        aarch64)
            GO_ARCH="arm64"
            ;;
        *)
            echo "❌ Unsupported architecture: $ARCH"
            exit 1
            ;;
    esac
    
    # Download Go
    GO_URL="https://go.dev/dl/go${GO_VERSION}.linux-${GO_ARCH}.tar.gz"
    TEMP_DIR=$(mktemp -d)
    trap "rm -rf $TEMP_DIR" EXIT
    
    echo "Downloading from: $GO_URL"
    if command -v curl &> /dev/null; then
        curl -sL "$GO_URL" -o "$TEMP_DIR/go.tar.gz"
    elif command -v wget &> /dev/null; then
        wget -q "$GO_URL" -O "$TEMP_DIR/go.tar.gz"
    else
        echo "❌ Neither curl nor wget found"
        exit 1
    fi
    
    # Install Go
    echo "Installing Go..."
    sudo rm -rf /usr/local/go
    sudo tar -C /usr/local -xzf "$TEMP_DIR/go.tar.gz"
    
    # Add to PATH
    if ! grep -q "/usr/local/go/bin" ~/.bashrc; then
        echo 'export PATH=$PATH:/usr/local/go/bin' >> ~/.bashrc
    fi
    
    export PATH=$PATH:/usr/local/go/bin
    echo "✓ Go installed successfully"
fi

echo ""
echo "⬇️  Cloning Savannah Cloud repository..."

# Clone repository
TEMP_DIR=$(mktemp -d)
trap "rm -rf $TEMP_DIR" EXIT

git clone --depth 1 https://github.com/$REPO.git "$TEMP_DIR/repo"
cd "$TEMP_DIR/repo/cmd/console"

echo "🔨 Building savannah-console..."
go build -ldflags="-s -w -X main.Version=${VERSION}" -o savannah-console

# Verify binary
if ! ./savannah-console version &> /dev/null; then
    echo "❌ Build verification failed"
    exit 1
fi

echo "✓ Build successful"
echo ""

# Install
echo "📦 Installing to $INSTALL_DIR..."
if [ -w "$INSTALL_DIR" ]; then
    cp savannah-console "$INSTALL_DIR/savannah-console"
else
    echo "⚠️  Need sudo to install to $INSTALL_DIR"
    sudo cp savannah-console "$INSTALL_DIR/savannah-console"
fi

# Verify installation
if command -v savannah-console &> /dev/null; then
    echo ""
    echo "✅ Installation successful!"
    echo ""
    echo "Savannah Cloud Console v$(savannah-console version 2>&1 | grep -o 'v[0-9.]*' || echo $VERSION)"
    echo ""
    echo "Next steps:"
    echo "  1. Set your API key:"
    echo "     export SAVANNAH_API_KEY=\"rtq_your_key_here\""
    echo ""
    echo "  2. Start the console:"
    echo "     savannah-console"
    echo ""
    echo "  3. Get help:"
    echo "     savannah-console help"
    echo ""
else
    echo "❌ Installation failed. savannah-console not found in PATH"
    exit 1
fi
