import { useState, useRef, useEffect, ReactNode } from 'react'

export interface MenuItem {
  label?: string
  icon?: ReactNode
  variant?: 'default' | 'danger'
  onClick?: () => void
  separator?: boolean
  toggle?: { checked: boolean; onChange: (v: boolean) => void }
}

interface DropdownMenuProps {
  trigger: ReactNode
  items: MenuItem[]
  align?: 'left' | 'right'
}

export default function DropdownMenu({ trigger, items, align = 'right' }: DropdownMenuProps) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  return (
    <div ref={ref} className="relative">
      <div onClick={() => setOpen(o => !o)} className="cursor-pointer">
        {trigger}
      </div>

      {open && (
        <div
          className={`
            absolute z-50 mt-1.5 w-52 bg-surface-raised rounded-card shadow-dropdown
            border border-border py-1 animate-scale-in origin-top-right
            ${align === 'right' ? 'right-0' : 'left-0'}
          `}
        >
          {items.map((item, i) => {
            if (item.separator) {
              return <div key={i} className="my-1 h-px bg-border mx-2" />
            }

            if (item.toggle) {
              return (
                <div key={i} className="flex items-center justify-between px-3.5 py-2.5">
                  <span className="text-sm font-semibold text-ink">{item.label}</span>
                  <button
                    type="button"
                    onClick={() => item.toggle!.onChange(!item.toggle!.checked)}
                    className={`relative w-[38px] h-[22px] rounded-full transition-all duration-200 flex-shrink-0 ${item.toggle.checked ? 'bg-ink' : 'bg-border-strong'}`}
                  >
                    <span className={`absolute top-[3px] w-4 h-4 rounded-full bg-white shadow-sm transition-all duration-200 ${item.toggle.checked ? 'left-[19px]' : 'left-[3px]'}`} />
                  </button>
                </div>
              )
            }

            return (
              <button
                key={i}
                onClick={() => { item.onClick?.(); setOpen(false) }}
                className={`
                  w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm transition-colors
                  ${item.variant === 'danger'
                    ? 'text-danger hover:bg-[#FEE2E2]'
                    : 'text-ink-secondary hover:bg-canvas hover:text-ink'
                  }
                `}
              >
                {item.icon && <span className="w-4 h-4 flex-shrink-0 opacity-70">{item.icon}</span>}
                {item.label}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
