#!/bin/bash
# Build script for Savannah Cloud Console
# Builds binaries for Linux, macOS, and Windows

set -e

VERSION="1.0.0"
BINARY_NAME="savannah-console"
OUTPUT_DIR="../../releases"

echo "Building Savannah Cloud Console v${VERSION}..."
mkdir -p "$OUTPUT_DIR"

# Linux x86_64
echo "Building Linux x86_64..."
GOOS=linux GOARCH=amd64 go build -ldflags="-s -w -X main.Version=${VERSION}" -o "$OUTPUT_DIR/${BINARY_NAME}-linux-amd64"

# Linux ARM64
echo "Building Linux ARM64..."
GOOS=linux GOARCH=arm64 go build -ldflags="-s -w -X main.Version=${VERSION}" -o "$OUTPUT_DIR/${BINARY_NAME}-linux-arm64"

# macOS x86_64
echo "Building macOS x86_64..."
GOOS=darwin GOARCH=amd64 go build -ldflags="-s -w -X main.Version=${VERSION}" -o "$OUTPUT_DIR/${BINARY_NAME}-darwin-amd64"

# macOS ARM64 (Apple Silicon)
echo "Building macOS ARM64..."
GOOS=darwin GOARCH=arm64 go build -ldflags="-s -w -X main.Version=${VERSION}" -o "$OUTPUT_DIR/${BINARY_NAME}-darwin-arm64"

# Windows x86_64
echo "Building Windows x86_64..."
GOOS=windows GOARCH=amd64 go build -ldflags="-s -w -X main.Version=${VERSION}" -o "$OUTPUT_DIR/${BINARY_NAME}-windows-amd64.exe"

# Windows ARM64
echo "Building Windows ARM64..."
GOOS=windows GOARCH=arm64 go build -ldflags="-s -w -X main.Version=${VERSION}" -o "$OUTPUT_DIR/${BINARY_NAME}-windows-arm64.exe"

echo ""
echo "✓ Build complete! Binaries in $OUTPUT_DIR:"
ls -lh "$OUTPUT_DIR"

# Create checksums
echo ""
echo "Creating checksums..."
cd "$OUTPUT_DIR"
sha256sum * > SHA256SUMS
echo "✓ Checksums created"

echo ""
echo "Release v${VERSION} ready for deployment!"
