import { useEffect, useRef, useState } from 'react'
import { LayoutDashboard, ReceiptText, WalletCards, LogOut, Menu, X } from 'lucide-react'
import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../context/auth'
import Brand from './Brand'

const navItems = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/transactions', label: 'Transactions', icon: ReceiptText },
  { to: '/budgets', label: 'Budgets', icon: WalletCards },
]

export default function AppLayout() {
  const { user, logout } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef(null)
  const menuButtonRef = useRef(null)

  useEffect(() => {
    if (!menuOpen) return undefined
    const previousFocus = document.activeElement
    const menuButton = menuButtonRef.current
    menuRef.current?.querySelector('button')?.focus()
    const handleMenuKeys = (event) => {
      if (event.key === 'Escape') {
        setMenuOpen(false)
        return
      }
      if (event.key !== 'Tab' || !menuRef.current) return
      const controls = [...menuRef.current.querySelectorAll('a, button:not([disabled])')]
      if (!controls.length) return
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
    document.addEventListener('keydown', handleMenuKeys)
    return () => {
      document.removeEventListener('keydown', handleMenuKeys)
      if (menuButton) menuButton.focus()
      else previousFocus?.focus?.()
    }
  }, [menuOpen])

  const nav = (
    <nav className="space-y-1.5" aria-label="Primary navigation">
      {navItems.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          onClick={() => setMenuOpen(false)}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-[var(--radius-control)] px-3.5 py-3 text-sm font-medium transition-colors ${
              isActive
                ? 'bg-forest-soft text-forest'
                : 'text-muted hover:bg-surface-muted hover:text-ink'
            }`
          }
        >
          <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
          {label}
        </NavLink>
      ))}
    </nav>
  )

  return (
    <div className="min-h-screen bg-canvas">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] flex-col border-r border-border bg-surface px-5 py-7 md:flex">
        <Brand />
        <p className="eyebrow mb-3 mt-12 px-3">Workspace</p>
        {nav}
        <UserFooter user={user} logout={logout} />
      </aside>

      {menuOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <button
            className="absolute inset-0 cursor-default bg-ink/35 backdrop-blur-[2px]"
            aria-label="Close navigation"
            onClick={() => setMenuOpen(false)}
          />
          <aside
            ref={menuRef}
            id="mobile-primary-navigation"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation"
            className="absolute inset-y-0 left-0 flex w-[min(20rem,88vw)] flex-col border-r border-border bg-surface px-5 py-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <Brand />
              <button className="button-quiet size-10 p-0" onClick={() => setMenuOpen(false)} aria-label="Close menu">
                <X size={20} aria-hidden="true" />
              </button>
            </div>
            <p className="eyebrow mb-3 mt-10 px-3">Workspace</p>
            {nav}
            <UserFooter user={user} logout={() => { setMenuOpen(false); logout() }} />
          </aside>
        </div>
      )}

      <header className="sticky top-0 z-30 flex h-[4.25rem] items-center justify-between border-b border-border bg-canvas/95 px-4 backdrop-blur md:hidden sm:px-6">
        <Brand />
        <button
          ref={menuButtonRef}
          className="button-secondary size-10 p-0"
          onClick={() => setMenuOpen(true)}
          aria-label="Open menu"
          aria-expanded={menuOpen}
          aria-controls="mobile-primary-navigation"
        >
          <Menu size={20} aria-hidden="true" />
        </button>
      </header>

      <main className="min-w-0 md:pl-[248px]">
        <div className="mx-auto min-h-screen w-full max-w-[1200px] px-4 py-7 sm:px-7 sm:py-9 lg:px-10 lg:py-11">
          <Outlet />
        </div>
      </main>
    </div>
  )
}

function UserFooter({ user, logout }) {
  return (
    <div className="mt-auto border-t border-border pt-5">
      <div className="mb-4 flex min-w-0 items-center gap-3 px-2">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-muted font-medium text-forest" aria-hidden="true">
          {user?.name?.trim()?.charAt(0)?.toUpperCase() || 'U'}
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-ink">{user?.name}</p>
          <p className="truncate text-xs text-muted">{user?.email}</p>
        </div>
      </div>
      <button
        type="button"
        onClick={logout}
        className="button-quiet w-full justify-start"
      >
        <LogOut size={17} aria-hidden="true" />
        Log out
      </button>
    </div>
  )
}
