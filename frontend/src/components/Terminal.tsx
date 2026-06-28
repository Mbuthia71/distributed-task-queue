import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Terminal as TerminalIcon, X, Maximize2, Minimize2, Copy } from "lucide-react";

interface TerminalProps {
  isOpen?: boolean;
  onClose?: () => void;
}

export function Terminal({ isOpen = true, onClose }: TerminalProps) {
  const [history, setHistory] = useState<string[]>([
    "Savannah Cloud CLI v1.0.0",
    "Type 'help' for available commands",
    "",
  ]);
  const [input, setInput] = useState("");
  const [minimized, setMinimized] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen && !minimized) {
      inputRef.current?.focus();
    }
  }, [isOpen, minimized]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [history]);

  const commands: Record<string, (args: string[]) => string> = {
    help: () => `
Available commands:
  help              Show this help message
  clear             Clear terminal
  domains           List all domains
  deployments       List all deployments
  status            Show system status
  dns <domain>      Show DNS records for domain
  logs [deployment] Show logs for deployment
  whoami            Show current user
  version           Show CLI version
`,
    clear: () => {
      setHistory([]);
      return "";
    },
    domains: () => {
      return "Fetching domains...\nNo domains found. Use the Domains page to add domains.";
    },
    deployments: () => {
      return "Fetching deployments...\nNo deployments found. Use the Deployments page to create deployments.";
    },
    status: () => {
      return `
System Status:
  API: Online
  Database: Connected
  Redis: Connected
  DNS: Online
  Uptime: 24h 32m
`;
    },
    dns: (args) => {
      if (!args[0]) return "Usage: dns <domain>";
      return `DNS records for ${args[0]}:\nFetching...`;
    },
    logs: (args) => {
      const deployment = args[0] || "all";
      return `Logs for ${deployment}:\nNo logs available.`;
    },
    whoami: () => {
      return "User: authenticated\nEmail: user@savannahcloud.com";
    },
    version: () => {
      return "Savannah Cloud CLI v1.0.0";
    },
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;

    const [cmd, ...args] = input.trim().split(" ");
    const command = commands[cmd.toLowerCase()];
    const output = command ? command(args) : `Command not found: ${cmd}. Type 'help' for available commands.`;

    setHistory((prev) => [...prev, `$ ${input}`, output]);
    setInput("");
  };

  if (!isOpen) return null;

  return (
    <motion.div
      initial={{ y: 20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      className="fixed bottom-4 right-4 z-50 w-[600px] max-w-[calc(100vw-2rem)]"
    >
      <div className="card-anchor overflow-hidden rounded-xl">
        {/* Header */}
        <div className="flex items-center justify-between bg-anchor px-4 py-2">
          <div className="flex items-center gap-2 text-anchor-foreground">
            <TerminalIcon className="size-4" />
            <span className="text-sm font-semibold">Terminal</span>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setMinimized(!minimized)}
              className="p-1 rounded hover:bg-white/10 text-white/70 hover:text-white transition-colors"
            >
              {minimized ? <Maximize2 className="size-4" /> : <Minimize2 className="size-4" />}
            </button>
            <button
              onClick={onClose}
              className="p-1 rounded hover:bg-white/10 text-white/70 hover:text-white transition-colors"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <AnimatePresence>
          {!minimized && (
            <motion.div
              initial={{ height: 0 }}
              animate={{ height: 400 }}
              exit={{ height: 0 }}
              className="bg-[#0d1117] overflow-hidden"
            >
              <div
                ref={scrollRef}
                className="h-[360px] overflow-y-auto p-4 font-mono text-sm"
              >
                {history.map((line, i) => (
                  <div key={i} className="whitespace-pre-wrap text-green-400">
                    {line}
                  </div>
                ))}
                <form onSubmit={handleSubmit} className="flex items-center gap-2 mt-2">
                  <span className="text-green-400">$</span>
                  <input
                    ref={inputRef}
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    className="flex-1 bg-transparent outline-none text-green-400"
                    placeholder="Type a command..."
                  />
                </form>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
