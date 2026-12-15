import { Inbox } from 'lucide-react'

export default function EmptyState({ title, children, action }) {
  return (
    <div className="flex min-h-52 flex-col items-center justify-center px-5 py-10 text-center" role="status">
      <span className="mb-4 flex size-12 items-center justify-center rounded-2xl bg-surface-muted text-muted" aria-hidden="true">
        <Inbox size={21} strokeWidth={1.7} />
      </span>
      <h3 className="font-medium text-ink">{title}</h3>
      {children && <p className="mt-1.5 max-w-sm text-sm leading-6 text-muted">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}
