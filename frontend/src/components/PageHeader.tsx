import { motion } from "framer-motion";
import type { ReactNode } from "react";
import { GlobalSearch } from "@/components/GlobalSearch";

export function PageHeader({
  title,
  description,
  searchPlaceholder,
  actions,
}: {
  title: string;
  description?: string;
  searchPlaceholder?: string;
  actions?: ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className="mb-8 flex flex-wrap items-end justify-between gap-4"
    >
      <div className="min-w-0">
        <div className="label-eyebrow mb-2">Overview</div>
        <h1 className="display text-4xl font-normal tracking-tight text-foreground md:text-[2.75rem]">{title}</h1>
        {description && (
          <p className="mt-2 max-w-xl text-sm text-muted-foreground">{description}</p>
        )}
      </div>
      <div className="flex items-center gap-3">
        {searchPlaceholder && (
          <GlobalSearch className="w-72" placeholder={searchPlaceholder} />
        )}
        {actions}
      </div>
    </motion.div>
  );
}
