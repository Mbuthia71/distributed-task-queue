import { createContext, useContext, useState, useCallback, ReactNode } from 'react'
import { CheckCircle, XCircle, AlertCircle, X } from 'lucide-react'

type ToastType = 'success' | 'error' | 'info'

interface Toast {
  id: string
  type: ToastType
  message: string
}

interface ToastCtx {
  toast: (message: string, type?: ToastType) => void
}

const ToastContext = createContext<ToastCtx>({ toast: () => {} })

export function useToast() {
  return useContext(ToastContext)
}

const icons: Record<ToastType, React.ElementType> = {
  success: CheckCircle,
  error: XCircle,
  info: AlertCircle,
}

const styles: Record<ToastType, string> = {
  success: 'border-accent/30 bg-surface-raised',
  error: 'border-danger/30 bg-surface-raised',
  info: 'border-border bg-surface-raised',
}

const iconStyles: Record<ToastType, string> = {
  success: 'text-accent',
  error: 'text-danger',
  info: 'text-ink-secondary',
}

function ToastItem({ t, onRemove }: { t: Toast; onRemove: (id: string) => void }) {
  const Icon = icons[t.type]
  return (
    <div className={`flex items-start gap-3 px-4 py-3.5 rounded-card border shadow-card-md min-w-[280px] max-w-sm animate-slide-up ${styles[t.type]}`}>
      <Icon className={`w-4 h-4 mt-0.5 flex-shrink-0 ${iconStyles[t.type]}`} />
      <p className="flex-1 text-ink text-sm font-medium leading-snug">{t.message}</p>
      <button onClick={() => onRemove(t.id)} className="text-ink-tertiary hover:text-ink transition-colors -mt-0.5 -mr-1">
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  )
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])

  const toast = useCallback((message: string, type: ToastType = 'info') => {
    const id = Math.random().toString(36).slice(2)
    setToasts(prev => [...prev, { id, type, message }])
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 4000)
  }, [])

  const remove = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id))
  }, [])

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div className="fixed bottom-6 right-6 z-[100] flex flex-col gap-2.5">
        {toasts.map(t => (
          <ToastItem key={t.id} t={t} onRemove={remove} />
        ))}
      </div>
    </ToastContext.Provider>
  )
}
