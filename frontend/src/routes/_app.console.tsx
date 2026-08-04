import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Terminal as TerminalIcon, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { useAuth } from "@/lib/auth";
import {
  getStatus,
  getUsage,
  listMembers,
  listDeployments,
  listRawApiKeys,
  listDomains,
} from "@/lib/services";

export const Route = createFileRoute("/_app/console")({
  component: ConsolePage,
});

type LineKind = "in" | "out" | "err" | "info" | "ok";
interface Line {
  kind: LineKind;
  text: string;
}

const PROMPT_HINT = `Savannah Cloud Console — type "help" for commands.`;

function ConsolePage() {
  const { user } = useAuth();
  const [lines, setLines] = useState<Line[]>([{ kind: "info", text: PROMPT_HINT }]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState<string[]>([]);
  const [histIdx, setHistIdx] = useState(-1);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const org = user?.org ?? "savannah";
  const slug = org.toLowerCase().replace(/\s+/g, "-");

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [lines, busy]);

  function push(...newLines: Line[]) {
    setLines((prev) => [...prev, ...newLines]);
  }
  const out = (text: string) => ({ kind: "out" as const, text });
  const ok = (text: string) => ({ kind: "ok" as const, text });
  const err = (text: string) => ({ kind: "err" as const, text });

  async function run(raw: string) {
    const cmd = raw.trim();
    push({ kind: "in", text: `${slug} $ ${cmd}` });
    if (!cmd) return;

    setHistory((prev) => [cmd, ...prev].slice(0, 100));
    setHistIdx(-1);

    const [name, ...args] = cmd.split(/\s+/);
    setBusy(true);
    try {
      await dispatch(name.toLowerCase(), args);
    } catch (e) {
      push(err(`✗ ${e instanceof Error ? e.message : "command failed"}`));
    } finally {
      setBusy(false);
    }
  }

  async function dispatch(name: string, args: string[]) {
    switch (name) {
      case "help":
        push(
          out("Available commands:"),
          out("  help                Show this help"),
          out("  clear               Clear the screen"),
          out("  whoami              Show current user & org"),
          out("  status              Platform component health"),
          out("  usage               Account job/usage metrics"),
          out("  deployments         List deployments"),
          out("  keys                List API keys"),
          out("  domains             List custom domains"),
          out("  members | team      List org members"),
          out("  version             Console version"),
        );
        return;

      case "clear":
        setLines([]);
        return;

      case "version":
        push(out("Savannah Cloud Console v1.0.0 (web)"));
        return;

      case "whoami":
        push(
          out(`user:  ${user?.email ?? "—"}`),
          out(`role:  ${user?.role ?? "—"}`),
          out(`org:   ${org}`),
        );
        return;

      case "status": {
        const s = await getStatus();
        push(ok("Platform status:"));
        for (const c of s.components) {
          const mark = c.status === "operational" ? "●" : "✗";
          push(out(`  ${mark} ${c.name.padEnd(24)} ${c.status}`));
        }
        return;
      }

      case "usage": {
        const u = await getUsage();
        push(
          ok("Usage:"),
          out(`  jobs total:      ${u.total}`),
          out(`  jobs done:       ${u.done}`),
          out(`  jobs failed:     ${u.failed}`),
          out(`  success rate:    ${u.success_rate.toFixed(1)}%`),
          out(`  jobs today:      ${u.jobs_today}`),
          out(`  jobs this week:  ${u.jobs_week}`),
        );
        return;
      }

      case "deployments": {
        const list = await listDeployments();
        if (!list.length) {
          push(out("(no deployments)"));
          return;
        }
        push(ok(`${list.length} deployment(s):`));
        for (const d of list) {
          push(out(`  ${d.id.slice(0, 8)}  ${d.name.padEnd(24)} ${d.status.padEnd(10)} ${d.branch}`));
        }
        return;
      }

      case "keys": {
        const list = await listRawApiKeys();
        if (!list.length) {
          push(out("(no API keys)"));
          return;
        }
        push(ok(`${list.length} key(s):`));
        for (const k of list) {
          push(out(`  ${k.id.slice(0, 8)}  ${k.name.padEnd(24)} ${k.prefix.padEnd(14)} [${k.scopes.join(",")}]`));
        }
        return;
      }

      case "domains": {
        const list = await listDomains();
        if (!list.length) {
          push(out("(no custom domains)"));
          return;
        }
        push(ok(`${list.length} domain(s):`));
        for (const d of list) push(out(`  ${d.domain.padEnd(32)} ${d.status}`));
        return;
      }

      case "members":
      case "team": {
        const members = await listMembers();
        if (!members.length) {
          push(out("(no members)"));
          return;
        }
        push(ok(`${members.length} member(s):`));
        for (const m of members) push(out(`  ${m.email.padEnd(32)} ${m.role}`));
        return;
      }

      default:
        push(err(`command not found: ${name} — type "help"`));
    }
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" && !busy) {
      const val = input;
      setInput("");
      void run(val);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (history.length === 0) return;
      const next = Math.min(histIdx + 1, history.length - 1);
      setHistIdx(next);
      setInput(history[next]);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      const next = histIdx - 1;
      if (next < 0) {
        setHistIdx(-1);
        setInput("");
        return;
      }
      setHistIdx(next);
      setInput(history[next]);
    } else if (e.key === "l" && e.ctrlKey) {
      e.preventDefault();
      setLines([]);
    }
  }

  const colorFor: Record<LineKind, string> = {
    in: "text-emerald-300",
    out: "text-slate-300",
    err: "text-rose-400",
    info: "text-slate-500",
    ok: "text-emerald-400",
  };

  return (
    <div className="max-w-5xl">
      <PageHeader
        title="Console"
        description="Run live commands against your Savannah Cloud account."
        actions={
          <button
            onClick={() => setLines([])}
            className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-medium text-foreground hover:bg-muted"
          >
            <Trash2 className="size-4" /> Clear
          </button>
        }
      />

      <div
        className="overflow-hidden rounded-[var(--radius)] border border-border bg-[#0c0f14] shadow-[0_24px_48px_-24px_oklch(0.2_0.03_160_/_0.25)]"
        onClick={() => inputRef.current?.focus()}
      >
        <div className="flex items-center gap-3 border-b border-white/5 bg-[#161b22] px-4 py-3">
          <div className="flex gap-2">
            <div className="size-3 rounded-full bg-red-500/80" />
            <div className="size-3 rounded-full bg-yellow-500/80" />
            <div className="size-3 rounded-full bg-green-500/80" />
          </div>
          <span className="flex items-center gap-1.5 font-mono text-xs text-slate-400">
            <TerminalIcon className="size-3.5" /> {slug}@savannah-cloud
          </span>
        </div>

        <div className="h-[60vh] overflow-y-auto p-4 font-mono text-[13px] leading-relaxed">
          {lines.map((l, i) => (
            <div key={i} className={`whitespace-pre-wrap break-words ${colorFor[l.kind]}`}>
              {l.text}
            </div>
          ))}

          <div className="mt-1 flex items-center gap-2">
            <span className="shrink-0 text-emerald-400">{slug} $</span>
            <input
              ref={inputRef}
              autoFocus
              value={input}
              disabled={busy}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              spellCheck={false}
              autoComplete="off"
              className="flex-1 bg-transparent text-slate-200 caret-emerald-400 outline-none disabled:opacity-50"
            />
            {busy && <span className="animate-pulse text-slate-500">running…</span>}
          </div>
          <div ref={endRef} />
        </div>
      </div>

      <p className="mt-3 text-xs text-muted-foreground">
        Tip: use <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 text-[11px]">↑</kbd> /{" "}
        <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 text-[11px]">↓</kbd> for history,{" "}
        <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 text-[11px]">Ctrl+L</kbd> to clear.
      </p>
    </div>
  );
}
