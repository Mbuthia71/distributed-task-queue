# Savannah Cloud Console Releases

Official releases of the Savannah Cloud Console CLI tool.

## Download

Visit **https://releases.savannahcloud.com** to download the latest version for your operating system.

## Quick Install

### macOS / Linux

```bash
curl -sL https://releases.savannahcloud.com/install.sh | bash
```

### Windows (PowerShell)

```powershell
iwr https://releases.savannahcloud.com/install.ps1 | iex
```

## Supported Platforms

- **Linux**: x86_64, ARM64
- **macOS**: x86_64 (Intel), ARM64 (Apple Silicon)
- **Windows**: x86_64, ARM64

## Verify Downloads

All releases include SHA256 checksums. Verify your download:

```bash
sha256sum -c SHA256SUMS
```

## Release Notes

### v1.0.0 (Current)

**Features:**
- Interactive REPL with `savannah>` prompt
- Natural language DSL for 10+ commands
- Colored output with ANSI codes
- Command history and script mode
- Full API client integration

**Commands:**
- SMS: `send sms to <phone> message "<text>"`
- Email: `send email to <email> subject "<subject>" body "<body>"`
- DNS: `list dns records for <domain>`, `add dns record to <domain>...`
- API Keys: `list api keys`, `create api key name "<name>"`
- Domains: `list domains`, `add domain <hostname>`

**Improvements:**
- First CLI engine built in Kenya
- Lightning-fast Go implementation
- Secure API key handling
- Comprehensive documentation

## Usage

1. **Set API Key:**
   ```bash
   export SAVANNAH_API_KEY="rtq_your_key_here"
   ```

2. **Start Console:**
   ```bash
   savannah-console
   ```

3. **Get Help:**
   ```bash
   savannah-console help
   ```

## Build from Source

```bash
cd cmd/console
go build -o savannah-console
```

## Contributing

Contributions are welcome! Please see [CONTRIBUTING.md](../CONTRIBUTING.md) for guidelines.

## License

MIT License - See [LICENSE](../LICENSE) for details.

## Support

- **Documentation**: https://docs.savannahcloud.com
- **GitHub**: https://github.com/Mbuthia71/distributed-task-queue
- **Issues**: https://github.com/Mbuthia71/distributed-task-queue/issues
- **Email**: support@savannahcloud.com

---

Made with ❤️ in Kenya by Savannah Cloud
