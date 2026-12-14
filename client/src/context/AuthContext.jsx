import { useCallback, useEffect, useMemo, useState } from 'react'
import { loginRequest, profileRequest, registerRequest } from '../api/auth'
import { AuthContext } from './auth'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = sessionStorage.getItem('expenseiq_user')
      return saved ? JSON.parse(saved) : null
    } catch {
      sessionStorage.removeItem('expenseiq_user')
      return null
    }
  })
  const [token, setToken] = useState(() => sessionStorage.getItem('expenseiq_token'))
  const [loading, setLoading] = useState(Boolean(token))

  const logout = useCallback(() => {
    sessionStorage.removeItem('expenseiq_token')
    sessionStorage.removeItem('expenseiq_user')
    setToken(null)
    setUser(null)
  }, [])

  const saveSession = useCallback((data) => {
    sessionStorage.setItem('expenseiq_token', data.token)
    sessionStorage.setItem('expenseiq_user', JSON.stringify(data.user))
    setToken(data.token)
    setUser(data.user)
  }, [])

  useEffect(() => {
    let ignore = false
    const restore = async () => {
      if (!token) {
        setLoading(false)
        return
      }
      setLoading(true)
      try {
        const data = await profileRequest()
        if (!ignore) {
          sessionStorage.setItem('expenseiq_user', JSON.stringify(data.user))
          setUser(data.user)
        }
      } catch {
        if (!ignore) logout()
      } finally {
        if (!ignore) setLoading(false)
      }
    }
    restore()
    return () => { ignore = true }
  }, [token, logout])

  useEffect(() => {
    const handleUnauthorized = () => logout()
    window.addEventListener('expenseiq:unauthorized', handleUnauthorized)
    return () => window.removeEventListener('expenseiq:unauthorized', handleUnauthorized)
  }, [logout])

  const login = useCallback(async (payload) => {
    const data = await loginRequest(payload)
    saveSession(data)
    return data.user
  }, [saveSession])

  const register = useCallback(async (payload) => {
    const data = await registerRequest(payload)
    saveSession(data)
    return data.user
  }, [saveSession])

  const value = useMemo(
    () => ({ user, token, loading, login, register, logout }),
    [user, token, loading, login, register, logout],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
