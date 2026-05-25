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
          <img src="/sav.png" alt="Savannah Cloud" className="h-16 w-auto object-contain" />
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
