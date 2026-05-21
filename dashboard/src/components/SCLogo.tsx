interface SCLogoProps {
  size?: number
  className?: string
}

export default function SCLogo({ size = 40, className = '' }: SCLogoProps) {
  return (
    <img
      src="/sav.png"
      width={size}
      height={size}
      alt="Savannah Cloud"
      className={`object-contain ${className}`}
      style={{ width: size, height: size }}
    />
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
