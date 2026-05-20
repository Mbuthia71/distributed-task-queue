interface ToggleProps {
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
  label?: string
}

export default function Toggle({ checked, onChange, disabled, label }: ToggleProps) {
  return (
    <label className={`inline-flex items-center gap-2.5 ${disabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}`}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => !disabled && onChange(!checked)}
        className={`
          relative w-[38px] h-[22px] rounded-full transition-all duration-200 flex-shrink-0
          ${checked ? 'bg-ink' : 'bg-border-strong'}
          ${!disabled ? 'hover:opacity-90 active:scale-95' : ''}
        `}
      >
        <span
          className={`
            absolute top-[3px] w-4 h-4 rounded-full bg-white shadow-sm transition-all duration-200
            ${checked ? 'left-[19px]' : 'left-[3px]'}
          `}
        />
      </button>
      {label && <span className="text-sm text-ink-secondary font-medium select-none">{label}</span>}
    </label>
  )
}
