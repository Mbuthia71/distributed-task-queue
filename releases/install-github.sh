#!/bin/bash
# Savannah Cloud Console Installer (GitHub Releases)
# Usage: curl -sL https://raw.githubusercontent.com/Mbuthia71/distributed-task-queue/master/releases/install-github.sh | bash

set -e

VERSION="1.0.0"
REPO="Mbuthia71/distributed-task-queue"
GITHUB_URL="https://github.com/$REPO/releases/download/v$VERSION"
INSTALL_DIR="${INSTALL_DIR:-/usr/local/bin}"

# Detect OS and architecture
OS=$(uname -s | tr '[:upper:]' '[:lower:]')
ARCH=$(uname -m)

# Map architecture names
case "$ARCH" in
  x86_64)
    ARCH="amd64"
    ;;
  aarch64)
    ARCH="arm64"
    ;;
  arm64)
    ARCH="arm64"
    ;;
  *)
    echo "❌ Unsupported architecture: $ARCH"
    exit 1
    ;;
esac

# Map OS names
case "$OS" in
  linux)
    OS="linux"
    ;;
  darwin)
    OS="darwin"
    ;;
  *)
    echo "❌ Unsupported OS: $OS"
    exit 1
    ;;
esac

BINARY_NAME="savannah-console-${OS}-${ARCH}"
DOWNLOAD_URL="${GITHUB_URL}/${BINARY_NAME}"

echo "╔════════════════════════════════════════════════════════════════╗"
echo "║     Savannah Cloud Console Installer v${VERSION}                 ║"
echo "╚════════════════════════════════════════════════════════════════╝"
echo ""
echo "Detected: $OS/$ARCH"
echo "Downloading from: GitHub Releases"
echo ""

# Create temporary directory
TEMP_DIR=$(mktemp -d)
trap "rm -rf $TEMP_DIR" EXIT

# Download binary
echo "⬇️  Downloading savannah-console..."
if command -v curl &> /dev/null; then
  curl -sL "$DOWNLOAD_URL" -o "$TEMP_DIR/$BINARY_NAME"
elif command -v wget &> /dev/null; then
  wget -q "$DOWNLOAD_URL" -O "$TEMP_DIR/$BINARY_NAME"
else
  echo "❌ Neither curl nor wget found. Please install one of them."
  exit 1
fi

# Check if download was successful
if [ ! -f "$TEMP_DIR/$BINARY_NAME" ]; then
  echo "❌ Failed to download binary"
  exit 1
fi

# Make executable
chmod +x "$TEMP_DIR/$BINARY_NAME"

# Verify binary works
if ! "$TEMP_DIR/$BINARY_NAME" version &> /dev/null; then
  echo "❌ Downloaded binary failed verification"
  exit 1
fi

# Install
echo "📦 Installing to $INSTALL_DIR..."
if [ -w "$INSTALL_DIR" ]; then
  cp "$TEMP_DIR/$BINARY_NAME" "$INSTALL_DIR/savannah-console"
else
  echo "⚠️  Need sudo to install to $INSTALL_DIR"
  sudo cp "$TEMP_DIR/$BINARY_NAME" "$INSTALL_DIR/savannah-console"
fi

# Verify installation
if command -v savannah-console &> /dev/null; then
  echo ""
  echo "✅ Installation successful!"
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
