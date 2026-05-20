import { useEffect, useState } from 'react'
import SCLogo from './SCLogo'

interface SplashScreenProps {
  onDone: () => void
}

export default function SplashScreen({ onDone }: SplashScreenProps) {
  const [phase, setPhase] = useState<'enter' | 'tagline' | 'exit'>('enter')

  useEffect(() => {
    const t1 = setTimeout(() => setPhase('tagline'), 900)
    const t2 = setTimeout(() => setPhase('exit'), 2400)
    const t3 = setTimeout(() => onDone(), 3000)
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3) }
  }, [onDone])

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-canvas transition-opacity duration-500 ${
        phase === 'exit' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div
        className={`flex flex-col items-center gap-5 transition-all duration-500 ${
          phase === 'enter' ? 'opacity-0 scale-95' : 'opacity-100 scale-100'
        }`}
        style={{ transitionTimingFunction: 'cubic-bezier(0.16,1,0.3,1)' }}
      >
        {/* Logo */}
        <div className="relative">
          <div className="w-20 h-20 rounded-[22px] bg-ink flex items-center justify-center shadow-card-md">
            {/* Acacia tree */}
            <svg width="48" height="48" viewBox="0 0 40 40" fill="none">
              <ellipse cx="20" cy="31" rx="11" ry="2.5" fill="#2D6A4F" opacity="0.5" />
              <rect x="18.5" y="19" width="3" height="10" rx="1.5" fill="#F2F0ED" />
              <ellipse cx="20" cy="17" rx="10" ry="4.5" fill="#52B788" />
              <ellipse cx="12" cy="18" rx="4" ry="2.5" fill="#74C69D" />
              <ellipse cx="28" cy="18" rx="4" ry="2.5" fill="#74C69D" />
              <ellipse cx="20" cy="15.5" rx="8" ry="3.5" fill="#74C69D" />
              <circle cx="31" cy="10" r="3" fill="#D68910" opacity="0.9" />
            </svg>
          </div>
        </div>

        {/* Name */}
        <div className="text-center">
          <h1 className="text-ink text-4xl font-black tracking-tight">Savannah Cloud</h1>
        </div>

        {/* Tagline */}
        <p
          className={`text-ink-tertiary text-sm font-medium tracking-wide transition-all duration-500 ${
            phase === 'tagline' || phase === 'exit' ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'
          }`}
        >
          Deploy with confidence. Scale with ease.
        </p>
      </div>

      {/* Loading bar */}
      <div className="absolute bottom-12 left-1/2 -translate-x-1/2 w-32">
        <div className="h-0.5 bg-border rounded-full overflow-hidden">
          <div
            className={`h-full bg-ink rounded-full transition-all ease-linear ${
              phase === 'tagline' ? 'w-1/2 duration-[1200ms]' :
              phase === 'exit' ? 'w-full duration-[700ms]' : 'w-0 duration-0'
            }`}
          />
        </div>
      </div>
    </div>
  )
}
