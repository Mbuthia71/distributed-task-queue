type BadgeVariant = 'active' | 'inactive' | 'pending' | 'failed' | 'building' | 'neutral'

interface BadgeProps {
  variant?: BadgeVariant
  children: React.ReactNode
  className?: string
}

const config: Record<BadgeVariant, { dot: string; bg: string; text: string }> = {
  active:   { dot: 'bg-accent-light', bg: 'bg-accent-bg',       text: 'text-accent' },
  inactive: { dot: 'bg-ink-disabled', bg: 'bg-surface',          text: 'text-ink-tertiary' },
  pending:  { dot: 'bg-warning',      bg: 'bg-[#FEF3C7]',        text: 'text-[#92400E]' },
  failed:   { dot: 'bg-danger',       bg: 'bg-[#FEE2E2]',        text: 'text-danger' },
  building: { dot: 'bg-blue-400',     bg: 'bg-[#DBEAFE]',        text: 'text-[#1E40AF]' },
  neutral:  { dot: 'bg-ink-disabled', bg: 'bg-[#F3F2EF]',        text: 'text-ink-secondary' },
}

export default function Badge({ variant = 'neutral', children, className = '' }: BadgeProps) {
  const c = config[variant]
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border border-black/5 ${c.bg} ${c.text} ${className}`}>
      <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${c.dot}`} />
      {children}
    </span>
  )
}
