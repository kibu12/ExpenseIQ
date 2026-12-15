import { useRef, useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import AuthLayout from '../components/AuthLayout'
import { Alert } from '../components/Feedback'
import { useAuth } from '../context/auth'

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState({ email: '', password: '' })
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
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) next.email = 'Enter a valid email address.'
    if (!form.password) next.password = 'Enter your password.'
    setErrors(next)
    setApiError('')
    if (Object.keys(next).length) return
    submitting.current = true
    setPending(true)
    try {
      await login({ email, password: form.password })
      navigate(location.state?.from?.pathname || '/dashboard', { replace: true })
    } catch (error) {
      setApiError(error.response?.data?.error?.message || 'Unable to log in. Check your connection and try again.')
    } finally {
      submitting.current = false
      setPending(false)
    }
  }

  return (
    <AuthLayout title="Welcome back" subtitle="Sign in to your ExpenseIQ account">
      <form onSubmit={submit} noValidate className="space-y-5">
        <Alert>{apiError}</Alert>
        <div className="space-y-1">
          <label htmlFor="email" className="field-label">Email</label>
          <input id="email" type="email" autoComplete="email" value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="field-control" aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'login-email-error' : undefined} />
          {errors.email && <p id="login-email-error" className="text-sm text-danger">{errors.email}</p>}
        </div>
        <div className="space-y-1">
          <label htmlFor="password" className="field-label">Password</label>
          <div className="relative">
            <input id="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password"
              value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="field-control pr-12" aria-invalid={Boolean(errors.password)}
              aria-describedby={errors.password ? 'login-password-error' : undefined} />
            <button type="button" onClick={() => setShowPassword(!showPassword)}
              className="button-quiet absolute right-1 top-1/2 size-10 -translate-y-1/2 p-0 text-muted"
              aria-label={showPassword ? 'Hide password' : 'Show password'}>
              {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
            </button>
          </div>
          {errors.password && <p id="login-password-error" className="text-sm text-danger">{errors.password}</p>}
        </div>
        <button type="submit" disabled={pending} className="button-primary w-full">
          {pending ? 'Signing in...' : 'Sign in'}
        </button>
      </form>
      <p className="mt-7 border-t border-border pt-6 text-center text-sm text-muted">
        New to ExpenseIQ? <Link className="font-semibold text-forest underline-offset-4 hover:underline" to="/register">Create an account</Link>
      </p>
    </AuthLayout>
  )
}
