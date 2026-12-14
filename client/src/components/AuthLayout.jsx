export default function AuthLayout({ children, title, subtitle }) {
  return (
    <main className="grid min-h-screen bg-slate-50 lg:grid-cols-[1fr_1.05fr]">
      <section className="hidden flex-col justify-between border-r border-slate-200 bg-white p-10 lg:flex">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-indigo-600 text-sm font-bold text-white">E</span>
          <span className="text-xl font-semibold text-slate-950">ExpenseIQ</span>
        </div>
        <div className="max-w-md pb-12">
          <p className="text-sm font-semibold uppercase tracking-widest text-indigo-600">Monthly clarity</p>
          <h2 className="mt-4 text-4xl font-semibold leading-tight tracking-tight text-slate-950">
            Know where every rupee goes.
          </h2>
        </div>
        <p className="text-sm text-slate-400">Private, account-owned expense tracking.</p>
      </section>
      <section className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <div className="mb-8 flex items-center gap-3">
              <span className="flex size-9 items-center justify-center rounded-xl bg-indigo-600 text-sm font-bold text-white">E</span>
              <span className="text-lg font-semibold">ExpenseIQ</span>
            </div>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-950">{title}</h1>
          {subtitle && <p className="mt-2 text-sm text-slate-600">{subtitle}</p>}
          <div className="mt-7">{children}</div>
        </div>
      </section>
    </main>
  )
}
