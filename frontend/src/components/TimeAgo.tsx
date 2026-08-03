import { timeAgo } from "@/lib/format";

/**
 * Relative timestamps depend on "now", which differs between the prerendered
 * HTML and the browser. suppressHydrationWarning keeps the client value.
 */
export function TimeAgo({ iso, className }: { iso: string; className?: string }) {
  return (
    <span suppressHydrationWarning className={className}>
      {timeAgo(iso)}
    </span>
  );
}
