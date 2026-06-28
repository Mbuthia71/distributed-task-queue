import { motion } from "framer-motion";
import type { ReactNode } from "react";
import { GlassKpiStrip, type KpiItem } from "./GlassKpiStrip";

export function PainterlyHero({
  eyebrow,
  titleStrong,
  titleSoft,
  titleIcon,
  description,
  action,
  tabs,
  activeTab,
  onTabChange,
  meta,
  kpis,
  className = "",
}: {
  eyebrow?: string;
  titleStrong: string;
  titleSoft?: string;
  titleIcon?: ReactNode;
  description?: string;
  action?: ReactNode;
  tabs?: readonly string[];
  activeTab?: string;
  onTabChange?: (t: string) => void;
  meta?: string;
  kpis?: KpiItem[];
  className?: string;
}) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      className={`hero-painterly p-8 md:p-12 ${className}`}
    >
      <span className="hero-painterly-image" />
      <span className="hero-painterly-grain" />


      <div className="relative">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="max-w-3xl">
            {eyebrow && (
              <div className="label-caps mb-3 text-white/70">{eyebrow}</div>
            )}
            <h1 className="display text-[2.4rem] font-bold leading-[1] tracking-tighter text-white md:text-[3.4rem]">
              <span>{titleStrong}</span>
              {titleSoft && (
                <>
                  {" "}
                  <span className="font-normal text-white/55">{titleSoft}</span>
                </>
              )}
              {titleIcon && (
                <span className="ml-3 inline-block align-middle text-white/75">
                  {titleIcon}
                </span>
              )}
            </h1>
            {description && (
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/75">
                {description}
              </p>
            )}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>

        {tabs && (
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-white/15">
            {tabs.map((t) => {
              const active = t === activeTab;
              return (
                <button
                  key={t}
                  onClick={() => onTabChange?.(t)}
                  className={`relative -mb-px pb-3 text-[15px] font-semibold transition-colors ${
                    active ? "text-white" : "text-white/55 hover:text-white/85"
                  }`}
                >
                  {t}
                  {active && (
                    <motion.span
                      layoutId="hero-painterly-tab"
                      className="absolute inset-x-0 -bottom-px h-[2px] rounded-full bg-white"
                    />
                  )}
                </button>
              );
            })}
            {meta && (
              <div className="ml-auto label-caps text-white/65">{meta}</div>
            )}
          </div>
        )}

        {kpis && kpis.length > 0 && (
          <div className="mt-6">
            <GlassKpiStrip items={kpis} />
          </div>
        )}
      </div>
    </motion.section>
  );
}
