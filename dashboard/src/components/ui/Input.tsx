import { forwardRef, InputHTMLAttributes } from 'react'

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string
  helper?: string
  icon?: React.ReactNode
}

const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, helper, icon, className = '', ...props }, ref) => {
    return (
      <div className="w-full">
        {label && (
          <label className="block text-ink text-sm font-semibold mb-1.5">
            {label}
          </label>
        )}
        <div className="relative">
          {icon && (
            <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-tertiary">
              {icon}
            </div>
          )}
          <input
            ref={ref}
            className={`
              w-full h-10 rounded-lg border border-white/70 bg-white/55 backdrop-blur-md text-ink text-sm
              placeholder:text-ink-tertiary
              transition-all duration-200
              focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 focus:shadow-md
              disabled:opacity-40 disabled:cursor-not-allowed
              ${icon ? 'pl-10 pr-4' : 'px-4'}
              ${error ? 'border-danger focus:border-danger focus:ring-danger/20' : ''}
              ${className}
            `}
            {...props}
          />
        </div>
        {error && <p className="mt-1.5 text-xs text-danger font-medium">{error}</p>}
        {helper && !error && <p className="mt-1.5 text-xs text-ink-tertiary">{helper}</p>}
      </div>
    )
  }
)

Input.displayName = 'Input'
export default Input
