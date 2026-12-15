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

  return (
    <AuthLayout title="Create your account" subtitle="Start tracking income, expenses and budgets">
      <form onSubmit={submit} noValidate className="space-y-5">
        <Alert>{apiError}</Alert>
        {[
          ['name', 'Full name', 'text', 'name'],
          ['email', 'Email', 'email', 'email'],
        ].map(([key, label, type, autoComplete]) => (
          <div key={key}>
            <label htmlFor={key} className="field-label">{label}</label>
            <input id={key} type={type} autoComplete={autoComplete} value={form[key]}
              onChange={(e) => setForm({ ...form, [key]: e.target.value })}
              className="field-control" aria-invalid={Boolean(errors[key])}
              aria-describedby={errors[key] ? `register-${key}-error` : undefined} />
            {errors[key] && <p id={`register-${key}-error`} className="mt-1 text-sm text-danger">{errors[key]}</p>}
          </div>
        ))}
        <div>
          <label htmlFor="password" className="field-label">Password</label>
          <div className="relative">
            <input id="password" type={showPassword ? 'text' : 'password'} autoComplete="new-password"
              value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="field-control pr-12" aria-invalid={Boolean(errors.password)}
              aria-describedby={errors.password ? 'register-password-error' : undefined} />
            <button type="button" onClick={() => setShowPassword(!showPassword)}
              className="button-quiet absolute right-1 top-1/2 size-10 -translate-y-1/2 p-0 text-muted"
              aria-label={showPassword ? 'Hide password' : 'Show password'}>
              {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
            </button>
          </div>
          {errors.password && <p id="register-password-error" className="mt-1 text-sm text-danger">{errors.password}</p>}
        </div>
        <button type="submit" disabled={pending} className="button-primary w-full">
          {pending ? 'Creating account...' : 'Create account'}
        </button>
      </form>
      <p className="mt-7 border-t border-border pt-6 text-center text-sm text-muted">
        Already have an account? <Link className="font-semibold text-forest underline-offset-4 hover:underline" to="/login">Sign in</Link>
      </p>
    </AuthLayout>
  )
}
