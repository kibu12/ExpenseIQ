export function Alert({ type = 'error', children }) {
  if (!children) return null
  const styles =
    type === 'error'
      ? 'border-red-200 bg-red-50 text-red-700'
      : 'border-amber-200 bg-amber-50 text-amber-800'
  return (
    <div role={type === 'error' ? 'alert' : 'status'} className={`rounded-lg border px-3 py-2.5 text-sm ${styles}`}>
      {children}
    </div>
  )
}

export function Loading({ label = 'Loading...' }) {
  return (
    <div className="flex min-h-40 items-center justify-center text-sm text-slate-500" role="status">
      {label}
    </div>
  )
}
