interface SCLogoProps {
  size?: number
  className?: string
}

export default function SCLogo({ size = 40, className = '' }: SCLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      {/* Savanna horizon base */}
      <rect width="40" height="40" rx="10" fill="#1A1A1A" />

      {/* Ground layer */}
      <ellipse cx="20" cy="30" rx="14" ry="3" fill="#2D6A4F" opacity="0.6" />

      {/* Acacia tree trunk */}
      <rect x="18.5" y="18" width="3" height="10" rx="1.5" fill="#F2F0ED" />

      {/* Acacia canopy - flat-topped signature shape */}
      <ellipse cx="20" cy="16" rx="10" ry="4.5" fill="#52B788" />
      <ellipse cx="12" cy="17" rx="4" ry="2.5" fill="#74C69D" />
      <ellipse cx="28" cy="17" rx="4" ry="2.5" fill="#74C69D" />
      <ellipse cx="20" cy="14.5" rx="8" ry="3.5" fill="#74C69D" />

      {/* Sun */}
      <circle cx="31" cy="10" r="3" fill="#D68910" opacity="0.9" />
    </svg>
  )
}

export function SCWordmark({ className = '' }: { className?: string }) {
  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <SCLogo size={32} />
      <div className="flex flex-col leading-none">
        <span className="text-ink font-black text-[15px] tracking-tight">Savannah</span>
        <span className="text-ink-secondary font-semibold text-[11px] tracking-widest uppercase">Cloud</span>
      </div>
    </div>
  )
}
