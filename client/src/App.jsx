function App() {
  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-6 py-4">
          <span className="flex size-10 items-center justify-center rounded-xl bg-indigo-600 font-semibold text-white">
            E
          </span>
          <span className="text-lg font-semibold tracking-tight">ExpenseIQ</span>
        </div>
      </header>

      <section className="mx-auto max-w-5xl px-6 py-20">
        <p className="text-sm font-semibold uppercase tracking-[0.16em] text-indigo-600">
          Project foundation
        </p>
        <h1 className="mt-4 max-w-2xl text-4xl font-semibold tracking-tight text-slate-950 sm:text-5xl">
          A clearer foundation for managing expenses.
        </h1>
        <p className="mt-5 max-w-xl text-lg leading-8 text-slate-600">
          ExpenseIQ is ready for its next development phase. The frontend and API
          are set up independently, with database and account features intentionally
          left for later.
        </p>
        <div className="mt-8 inline-flex items-center gap-2 rounded-full bg-indigo-50 px-4 py-2 text-sm font-medium text-indigo-700">
          <span className="size-2 rounded-full bg-indigo-600" aria-hidden="true" />
          Tailwind CSS is active
        </div>
      </section>
    </main>
  )
}

export default App
