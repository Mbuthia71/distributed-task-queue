import { useState } from 'react'
import { Download, Terminal, Zap, Shield, Code2, Github, ExternalLink, Copy, Check } from 'lucide-react'
import Button from '../components/ui/Button'

export default function Console() {
  const [copied, setCopied] = useState<string | null>(null)

  function copyToClipboard(text: string, id: string) {
    navigator.clipboard.writeText(text)
    setCopied(id)
    setTimeout(() => setCopied(null), 2000)
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-ink via-canvas to-surface">
      {/* Hero Section */}
      <div className="max-w-6xl mx-auto px-4 py-20 sm:py-32">
        <div className="text-center mb-16">
          <div className="inline-flex items-center gap-2 bg-accent/10 border border-accent/20 rounded-full px-4 py-2 mb-6">
            <Terminal className="w-4 h-4 text-accent" />
            <span className="text-accent text-sm font-semibold">First CLI Engine in Kenya</span>
          </div>
          
          <h1 className="text-5xl sm:text-7xl font-black text-white mb-6 tracking-tight">
            Savannah Cloud Console
          </h1>
          
          <p className="text-xl text-ink-tertiary max-w-2xl mx-auto mb-8">
            The most powerful command-line interface for managing cloud infrastructure. 
            Built in Go, designed for speed, built for Africa.
          </p>

          <div className="flex flex-col sm:flex-row gap-4 justify-center mb-12">
            <Button 
              size="lg" 
              icon={<Download className="w-5 h-5" />}
              onClick={() => window.location.href = '#download'}
            >
              Download Now
            </Button>
            <Button 
              size="lg" 
              variant="secondary"
              icon={<Github className="w-5 h-5" />}
              onClick={() => window.open('https://github.com/Mbuthia71/distributed-task-queue', '_blank')}
            >
              View on GitHub
            </Button>
          </div>

          {/* Version Badge */}
          <div className="inline-flex items-center gap-2 text-sm text-ink-tertiary">
            <span className="inline-block w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
            Version 1.0.0 • Production Ready
          </div>
        </div>

        {/* Terminal Preview */}
        <div className="bg-ink rounded-2xl border border-border overflow-hidden shadow-2xl mb-20">
          <div className="bg-ink-secondary px-6 py-4 flex items-center gap-3 border-b border-border">
            <div className="flex gap-2">
              <div className="w-3 h-3 rounded-full bg-red-500"></div>
              <div className="w-3 h-3 rounded-full bg-yellow-500"></div>
              <div className="w-3 h-3 rounded-full bg-green-500"></div>
            </div>
            <span className="text-ink-tertiary text-sm font-mono">savannah-console</span>
          </div>
          <div className="bg-ink p-6 font-mono text-sm text-green-400 overflow-x-auto">
            <div className="mb-2">$ <span className="text-white">savannah</span></div>
            <div className="mb-4 text-ink-tertiary">
╔════════════════════════════════════════════════════════════════╗
║     Welcome to Savannah Cloud Console v1.0.0                  ║
║     Type 'help' for commands or 'exit' to quit                ║
╚════════════════════════════════════════════════════════════════╝
            </div>
            <div className="mb-2"><span className="text-cyan-400">savannah></span> <span className="text-white">send sms to +254712345678 message "Hello World"</span></div>
            <div className="mb-4 text-green-400">✓ SMS sent to +254712345678</div>
            <div className="mb-2"><span className="text-cyan-400">savannah></span> <span className="text-white">list dns records for example.com</span></div>
            <div className="text-green-400">✓ DNS Records for example.com:</div>
            <div className="text-ink-tertiary ml-2">
  name: example.com.
  type: A
  ttl: 3600
  records: [1.2.3.4]
            </div>
          </div>
        </div>
      </div>

      {/* Features Section */}
      <div className="max-w-6xl mx-auto px-4 py-20">
        <h2 className="text-4xl font-black text-white mb-12 text-center">Why Savannah Console?</h2>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[
            {
              icon: <Zap className="w-6 h-6" />,
              title: "Lightning Fast",
              desc: "Built in Go for maximum performance. Commands execute in milliseconds."
            },
            {
              icon: <Terminal className="w-6 h-6" />,
              title: "Natural Language DSL",
              desc: "Write commands in plain English. No complex syntax to memorize."
            },
            {
              icon: <Shield className="w-6 h-6" />,
              title: "Secure by Default",
              desc: "API keys are hashed. All communication is encrypted over HTTPS."
            },
            {
              icon: <Code2 className="w-6 h-6" />,
              title: "Scriptable",
              desc: "Run batch operations from .savannah files. Perfect for automation."
            },
            {
              icon: <ExternalLink className="w-6 h-6" />,
              title: "Full API Access",
              desc: "Control SMS, Email, DNS, API Keys, and Domains from the command line."
            },
            {
              icon: <Github className="w-6 h-6" />,
              title: "Open Source",
              desc: "100% open source. Contribute, fork, and customize as needed."
            }
          ].map((feature, i) => (
            <div key={i} className="bg-surface rounded-xl border border-border p-6 hover:border-accent/50 transition-all">
              <div className="text-accent mb-4">{feature.icon}</div>
              <h3 className="text-white font-bold text-lg mb-2">{feature.title}</h3>
              <p className="text-ink-tertiary text-sm">{feature.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Commands Section */}
      <div className="max-w-6xl mx-auto px-4 py-20">
        <h2 className="text-4xl font-black text-white mb-12 text-center">Powerful Commands</h2>
        
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {[
            {
              category: "SMS & Email",
              commands: [
                "send sms to +254712345678 message \"Hello\"",
                "send email to user@example.com subject \"Test\" body \"Welcome\""
              ]
            },
            {
              category: "DNS Management",
              commands: [
                "list dns records for example.com",
                "add dns record to example.com name www type A value \"1.2.3.4\""
              ]
            },
            {
              category: "API Keys",
              commands: [
                "list api keys",
                "create api key name \"Production\" scopes \"sms,email\""
              ]
            },
            {
              category: "Domains",
              commands: [
                "list domains",
                "add domain example.com delegated"
              ]
            }
          ].map((section, i) => (
            <div key={i} className="bg-surface rounded-xl border border-border p-6">
              <h3 className="text-white font-bold text-lg mb-4">{section.category}</h3>
              <div className="space-y-3">
                {section.commands.map((cmd, j) => (
                  <div key={j} className="bg-ink rounded-lg p-3 flex items-center justify-between gap-2 group hover:bg-ink-secondary transition-all">
                    <code className="text-green-400 text-sm font-mono flex-1 overflow-x-auto">{cmd}</code>
                    <button
                      onClick={() => copyToClipboard(cmd, `cmd-${i}-${j}`)}
                      className="flex-shrink-0 p-2 hover:bg-ink-secondary rounded transition-all"
                    >
                      {copied === `cmd-${i}-${j}` ? (
                        <Check className="w-4 h-4 text-green-400" />
                      ) : (
                        <Copy className="w-4 h-4 text-ink-tertiary group-hover:text-white" />
                      )}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Download Section */}
      <div id="download" className="max-w-6xl mx-auto px-4 py-20">
        <div className="bg-gradient-to-r from-accent/10 to-accent/5 border border-accent/20 rounded-2xl p-12">
          <h2 className="text-4xl font-black text-white mb-8 text-center">Get Started in 3 Steps</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-12">
            {[
              {
                step: "1",
                title: "Download",
                desc: "Get the latest binary for your OS"
              },
              {
                step: "2",
                title: "Install",
                desc: "Move to /usr/local/bin or add to PATH"
              },
              {
                step: "3",
                title: "Run",
                desc: "Set API key and start using commands"
              }
            ].map((item, i) => (
              <div key={i} className="text-center">
                <div className="inline-flex items-center justify-center w-12 h-12 bg-accent text-ink rounded-full font-bold text-lg mb-4">
                  {item.step}
                </div>
                <h3 className="text-white font-bold text-lg mb-2">{item.title}</h3>
                <p className="text-ink-tertiary text-sm">{item.desc}</p>
              </div>
            ))}
          </div>

          <div className="space-y-4 max-w-2xl mx-auto">
            <div>
              <p className="text-ink-tertiary text-sm mb-2">macOS / Linux</p>
              <div className="bg-ink rounded-lg p-4 flex items-center justify-between gap-2">
                <code className="text-green-400 font-mono text-sm">curl -sL https://releases.savannahcloud.com/install.sh | bash</code>
                <button
                  onClick={() => copyToClipboard('curl -sL https://releases.savannahcloud.com/install.sh | bash', 'install-unix')}
                  className="flex-shrink-0 p-2 hover:bg-ink-secondary rounded transition-all"
                >
                  {copied === 'install-unix' ? (
                    <Check className="w-4 h-4 text-green-400" />
                  ) : (
                    <Copy className="w-4 h-4 text-ink-tertiary hover:text-white" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <p className="text-ink-tertiary text-sm mb-2">Windows (PowerShell)</p>
              <div className="bg-ink rounded-lg p-4 flex items-center justify-between gap-2">
                <code className="text-green-400 font-mono text-sm">iwr https://releases.savannahcloud.com/install.ps1 | iex</code>
                <button
                  onClick={() => copyToClipboard('iwr https://releases.savannahcloud.com/install.ps1 | iex', 'install-win')}
                  className="flex-shrink-0 p-2 hover:bg-ink-secondary rounded transition-all"
                >
                  {copied === 'install-win' ? (
                    <Check className="w-4 h-4 text-green-400" />
                  ) : (
                    <Copy className="w-4 h-4 text-ink-tertiary hover:text-white" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <p className="text-ink-tertiary text-sm mb-2">Set API Key</p>
              <div className="bg-ink rounded-lg p-4 flex items-center justify-between gap-2">
                <code className="text-green-400 font-mono text-sm">export SAVANNAH_API_KEY="rtq_your_key"</code>
                <button
                  onClick={() => copyToClipboard('export SAVANNAH_API_KEY="rtq_your_key"', 'apikey')}
                  className="flex-shrink-0 p-2 hover:bg-ink-secondary rounded transition-all"
                >
                  {copied === 'apikey' ? (
                    <Check className="w-4 h-4 text-green-400" />
                  ) : (
                    <Copy className="w-4 h-4 text-ink-tertiary hover:text-white" />
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Stats Section */}
      <div className="max-w-6xl mx-auto px-4 py-20">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
          {[
            { label: "Lines of Code", value: "1,550+" },
            { label: "Commands", value: "10+" },
            { label: "Platforms", value: "5+" },
            { label: "Users", value: "Growing" }
          ].map((stat, i) => (
            <div key={i} className="bg-surface rounded-xl border border-border p-6 text-center">
              <p className="text-accent font-black text-3xl mb-2">{stat.value}</p>
              <p className="text-ink-tertiary text-sm">{stat.label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* CTA Section */}
      <div className="max-w-6xl mx-auto px-4 py-20 text-center">
        <h2 className="text-4xl font-black text-white mb-6">Ready to Revolutionize Your Workflow?</h2>
        <p className="text-ink-tertiary text-lg mb-8 max-w-2xl mx-auto">
          Join developers across Kenya using Savannah Cloud Console to manage their infrastructure faster than ever before.
        </p>
        <Button 
          size="lg"
          icon={<Download className="w-5 h-5" />}
          onClick={() => window.location.href = '#download'}
        >
          Download Console v1.0.0
        </Button>
      </div>

      {/* Footer */}
      <div className="border-t border-border mt-20 py-12">
        <div className="max-w-6xl mx-auto px-4 text-center text-ink-tertiary text-sm">
          <p>Made with ❤️ in Kenya by Savannah Cloud</p>
          <p className="mt-2">© 2024 Savannah Cloud. All rights reserved.</p>
        </div>
      </div>
    </div>
  )
}
