type BadgeVariant = 'active' | 'inactive' | 'pending' | 'failed' | 'building' | 'neutral'

interface BadgeProps {
  variant?: BadgeVariant
  children: React.ReactNode
  className?: string
}

const config: Record<BadgeVariant, { dot: string; bg: string; text: string; pulse?: boolean }> = {
  active:   { dot: 'bg-success',      bg: 'bg-emerald-500/15',    text: 'text-emerald-700', pulse: true },
  inactive: { dot: 'bg-ink-disabled', bg: 'bg-white/45',          text: 'text-ink-tertiary' },
  pending:  { dot: 'bg-warning',      bg: 'bg-amber-400/20',      text: 'text-amber-800', pulse: true },
  failed:   { dot: 'bg-danger',       bg: 'bg-red-500/15',        text: 'text-red-700' },
  building: { dot: 'bg-blue-400',     bg: 'bg-blue-500/15',       text: 'text-blue-800', pulse: true },
  neutral:  { dot: 'bg-ink-disabled', bg: 'bg-white/45',          text: 'text-ink-secondary' },
}

export default function Badge({ variant = 'neutral', children, className = '' }: BadgeProps) {
  const c = config[variant]
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border border-white/60 backdrop-blur-sm ${c.bg} ${c.text} ${className}`}>
      <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${c.dot} ${c.pulse ? 'animate-pulse-dot' : ''}`} />
      {children}
    </span>
  )
}
