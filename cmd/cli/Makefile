.PHONY: build install clean help

BINARY_NAME=savannah
VERSION=1.0.0
INSTALL_PATH=/usr/local/bin

help:
	@echo "Savannah Cloud CLI - Build targets"
	@echo ""
	@echo "Targets:"
	@echo "  build       Build the CLI binary"
	@echo "  install     Build and install to /usr/local/bin"
	@echo "  clean       Remove build artifacts"
	@echo "  test        Run tests"
	@echo "  release     Build release binaries for multiple platforms"
	@echo ""

build:
	@echo "Building $(BINARY_NAME)..."
	go build -ldflags="-s -w -X main.Version=$(VERSION)" -o $(BINARY_NAME) .
	@echo "✓ Built: ./$(BINARY_NAME)"

install: build
	@echo "Installing to $(INSTALL_PATH)/$(BINARY_NAME)..."
	sudo mv $(BINARY_NAME) $(INSTALL_PATH)/
	@echo "✓ Installed: $(INSTALL_PATH)/$(BINARY_NAME)"
	@echo ""
	@echo "Verify installation:"
	@echo "  savannah version"

clean:
	@echo "Cleaning up..."
	rm -f $(BINARY_NAME)
	@echo "✓ Cleaned"

test:
	@echo "Running tests..."
	go test -v ./...

release:
	@echo "Building release binaries..."
	GOOS=linux GOARCH=amd64 go build -ldflags="-s -w -X main.Version=$(VERSION)" -o $(BINARY_NAME)-linux-amd64 .
	GOOS=linux GOARCH=arm64 go build -ldflags="-s -w -X main.Version=$(VERSION)" -o $(BINARY_NAME)-linux-arm64 .
	GOOS=darwin GOARCH=amd64 go build -ldflags="-s -w -X main.Version=$(VERSION)" -o $(BINARY_NAME)-darwin-amd64 .
	GOOS=darwin GOARCH=arm64 go build -ldflags="-s -w -X main.Version=$(VERSION)" -o $(BINARY_NAME)-darwin-arm64 .
	GOOS=windows GOARCH=amd64 go build -ldflags="-s -w -X main.Version=$(VERSION)" -o $(BINARY_NAME)-windows-amd64.exe .
	@echo "✓ Built release binaries:"
	@ls -lh $(BINARY_NAME)-*
