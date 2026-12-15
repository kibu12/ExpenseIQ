import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'

export default function Modal({ open, title, onClose, children }) {
  const dialogRef = useRef(null)
  const onCloseRef = useRef(onClose)

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    if (!open) return
    const previousFocus = document.activeElement
    const frame = requestAnimationFrame(() => {
      const firstControl = dialogRef.current?.querySelector(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )
      ;(firstControl || dialogRef.current)?.focus()
    })
    const keepFocusInside = (event) => {
      if (event.key === 'Escape') {
        onCloseRef.current()
        return
      }
      if (event.key !== 'Tab' || !dialogRef.current) return
      const controls = [...dialogRef.current.querySelectorAll(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )]
      if (!controls.length) {
        event.preventDefault()
        dialogRef.current.focus()
        return
      }
      const first = controls[0]
      const last = controls[controls.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', keepFocusInside)
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('keydown', keepFocusInside)
      previousFocus?.focus?.()
    }
  }, [open])

  if (!open) return null
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[rgba(24,24,27,0.42)] p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        tabIndex={-1}
        className="max-h-[92vh] w-full overflow-y-auto rounded-t-[1.5rem] border border-border bg-surface shadow-[0_20px_40px_-12px_rgba(24,24,27,0.14)] outline-none sm:max-w-lg sm:rounded-[1.5rem]"
      >
        <header className="flex items-center justify-between border-b border-border px-5 py-4 sm:px-6">
          <h2 id="modal-title" className="font-display text-xl font-medium text-ink">{title}</h2>
          <button type="button" onClick={onClose} className="button-quiet size-10 p-0" aria-label="Close dialog">
            <X size={20} aria-hidden="true" />
          </button>
        </header>
        <div className="p-5 sm:p-6">{children}</div>
      </section>
    </div>
  )
}
