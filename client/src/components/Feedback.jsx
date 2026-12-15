import { CircleAlert, Info } from 'lucide-react'

export function Alert({ type = 'error', children }) {
  if (!children) return null
  const styles =
    type === 'error'
      ? 'border-danger/20 bg-danger/5 text-danger'
      : 'border-warning/20 bg-warning/5 text-warning'
  const Icon = type === 'error' ? CircleAlert : Info
  return (
    <div role={type === 'error' ? 'alert' : 'status'} className={`flex items-start gap-2.5 rounded-[var(--radius-control)] border px-3.5 py-3 text-sm leading-5 ${styles}`}>
      <Icon className="mt-0.5 shrink-0" size={17} aria-hidden="true" />
      {children}
    </div>
  )
}

export function Loading({ label = 'Loading...' }) {
  return (
    <div className="flex min-h-52 items-center justify-center gap-3 text-sm text-muted" role="status" aria-live="polite">
      <span aria-hidden="true" className="size-5 animate-spin rounded-full border-2 border-border border-t-forest" />
      {label}
    </div>
  )
}
