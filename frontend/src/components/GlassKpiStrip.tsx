import { ArrowUpRight, ArrowDownRight } from "lucide-react";

export type KpiItem = {
  label: string;
  /** Integer part of the value, e.g. "1,230,340" or "$455,770" */
  value: string;
  /** Decimal portion rendered smaller, e.g. "69" → ".69" */
  decimal?: string;
  /** Delta percentage (positive = up arrow green; negative = down arrow coral) */
  deltaPct?: number;
  deltaLabel?: string;
  /** When true, a positive delta is bad (e.g. error rate). Inverts coloring. */
  invertDelta?: boolean;
};

export function GlassKpiStrip({ items }: { items: KpiItem[] }) {
  return (
    <div className="glass-strip relative grid grid-cols-2 gap-px overflow-hidden md:grid-cols-3 lg:grid-cols-5">
      {items.map((k, i) => {
        const positive = k.deltaPct === undefined
          ? undefined
          : k.invertDelta
            ? k.deltaPct < 0
            : k.deltaPct > 0;
        return (
          <div
            key={k.label + i}
            className="relative flex flex-col gap-2 px-5 py-4"
          >
            {i > 0 && (
              <span className="pointer-events-none absolute left-0 top-3 bottom-3 hidden w-px bg-white/15 md:block" />
            )}
            <div className="label-caps text-white/65">{k.label}</div>
            <div className="num-display flex items-baseline gap-0.5 text-white">
              <span className="text-[1.65rem] leading-none md:text-[1.85rem]">
                {k.value}
              </span>
              {k.decimal !== undefined && (
                <span className="num-decimal">.{k.decimal}</span>
              )}
            </div>
            {k.deltaPct !== undefined && (
              <div
                className={`flex items-center gap-1 text-[11px] font-semibold ${
                  positive ? "text-emerald-200" : "text-orange-200"
                }`}
              >
                {(k.deltaPct ?? 0) >= 0 ? (
                  <ArrowUpRight className="size-3.5" />
                ) : (
                  <ArrowDownRight className="size-3.5" />
                )}
                {k.deltaLabel ?? `${Math.abs(k.deltaPct).toFixed(1)}%`}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** Helper: split "1230340.69" → { value: "1,230,340", decimal: "69" } */
export function splitNumber(n: number, decimals = 2): { value: string; decimal: string } {
  const fixed = n.toFixed(decimals);
  const [int, dec] = fixed.split(".");
  return {
    value: Number(int).toLocaleString("en-US"),
    decimal: dec ?? "00",
  };
}
