import { HTMLAttributes, forwardRef } from 'react'

type GlassLevel = 'frosted' | 'clear' | 'light'

interface GlassCardProps extends HTMLAttributes<HTMLDivElement> {
  level?: GlassLevel
  hover?: boolean
}

const levels: Record<GlassLevel, string> = {
  frosted: 'glass-frosted',
  clear: 'glass-clear',
  light: 'glass-light',
}

/** Base glassmorphic container (Image 1 / Image 2 hierarchy).
 *  frosted → modals, focus surfaces · clear → primary cards · light → secondary info */
const GlassCard = forwardRef<HTMLDivElement, GlassCardProps>(
  ({ level = 'clear', hover = false, className = '', children, ...props }, ref) => (
    <div
      ref={ref}
      className={`rounded-card ${levels[level]} ${
        hover ? 'transition-all duration-300 hover:-translate-y-1 hover:shadow-card-md' : ''
      } ${className}`}
      {...props}
    >
      {children}
    </div>
  )
)

GlassCard.displayName = 'GlassCard'
export default GlassCard
