import { useRef, useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import AuthLayout from '../components/AuthLayout'
import { Alert } from '../components/Feedback'
import { useAuth } from '../context/auth'

export default function Register() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [showPassword, setShowPassword] = useState(false)
  const [errors, setErrors] = useState({})
  const [apiError, setApiError] = useState('')
  const [pending, setPending] = useState(false)
  const submitting = useRef(false)

  const submit = async (event) => {
    event.preventDefault()
    if (submitting.current) return
    const email = form.email.trim().toLowerCase()
    const next = {}
    if (form.name.trim().length < 2) next.name = 'Name must be at least 2 characters.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) next.email = 'Enter a valid email address.'
    if (form.password.length < 8) next.password = 'Password must be at least 8 characters.'
    setErrors(next)
    setApiError('')
    if (Object.keys(next).length) return
    submitting.current = true
    setPending(true)
    try {
      await register({ name: form.name.trim(), email, password: form.password })
      navigate('/dashboard', { replace: true })
    } catch (error) {
      setApiError(error.response?.data?.error?.message || 'Unable to create your account. Try again.')
    } finally {
      submitting.current = false
      setPending(false)
    }
  }

  const inputClass = 'mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-950 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100'
  return (
    <AuthLayout title="Create your account" subtitle="Start tracking income, expenses and budgets">
      <form onSubmit={submit} noValidate className="space-y-5">
        <Alert>{apiError}</Alert>
        {[
          ['name', 'Full name', 'text', 'name'],
          ['email', 'Email', 'email', 'email'],
        ].map(([key, label, type, autoComplete]) => (
          <div key={key}>
            <label htmlFor={key} className="text-sm font-medium text-slate-700">{label}</label>
            <input id={key} type={type} autoComplete={autoComplete} value={form[key]}
              onChange={(e) => setForm({ ...form, [key]: e.target.value })}
              className={inputClass} aria-invalid={Boolean(errors[key])} />
            {errors[key] && <p className="mt-1 text-xs text-red-600">{errors[key]}</p>}
          </div>
        ))}
        <div>
          <label htmlFor="password" className="text-sm font-medium text-slate-700">Password</label>
          <div className="relative">
            <input id="password" type={showPassword ? 'text' : 'password'} autoComplete="new-password"
              value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })}
              className={`${inputClass} pr-11`} aria-invalid={Boolean(errors.password)} />
            <button type="button" onClick={() => setShowPassword(!showPassword)}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-2 text-slate-500"
              aria-label={showPassword ? 'Hide password' : 'Show password'}>
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          {errors.password && <p className="mt-1 text-xs text-red-600">{errors.password}</p>}
        </div>
        <button type="submit" disabled={pending}
          className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60">
          {pending ? 'Creating account...' : 'Create account'}
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-600">
        Already have an account? <Link className="font-semibold text-indigo-700" to="/login">Sign in</Link>
      </p>
    </AuthLayout>
  )
}
