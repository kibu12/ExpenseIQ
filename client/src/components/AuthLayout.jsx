import Brand from './Brand'

export default function AuthLayout({ children, title, subtitle }) {
  return (
    <main className="grid min-h-screen bg-canvas lg:grid-cols-2">
      <section className="relative hidden min-h-screen flex-col justify-between overflow-hidden bg-canvas p-10 lg:flex xl:p-14">
        <Brand />
        <div className="relative z-10 max-w-xl pb-8">
          <p className="eyebrow text-forest">Monthly clarity</p>
          <h2 className="mt-5 max-w-lg font-display text-5xl font-medium leading-[1.08] tracking-tight text-ink xl:text-6xl">
            Know where every rupee goes.
          </h2>
          <p className="mt-6 max-w-md text-base leading-7 text-muted">
            Keep your spending, income and monthly plans in one thoughtful place.
          </p>
        </div>
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-28 -right-28 size-[30rem] rounded-full border border-forest/10">
          <div className="absolute inset-10 rounded-full border border-forest/10" />
          <div className="absolute inset-20 rounded-full border border-forest/10" />
          <div className="absolute inset-32 rounded-full bg-forest/5" />
        </div>
        <p className="text-xs tracking-wide text-muted">Your finances, organized around you.</p>
      </section>
      <section className="flex min-h-screen items-center justify-center bg-surface px-5 py-10 sm:px-10 lg:px-12">
        <div className="w-full max-w-[27rem]">
          <div className="mb-10 lg:hidden">
            <Brand />
          </div>
          <p className="eyebrow text-forest">ExpenseIQ account</p>
          <h1 className="mt-3 font-display text-4xl font-medium leading-tight tracking-tight text-ink sm:text-[2.75rem]">{title}</h1>
          {subtitle && <p className="mt-3 text-sm leading-6 text-muted">{subtitle}</p>}
          <div className="mt-8">{children}</div>
        </div>
      </section>
    </main>
  )
}
