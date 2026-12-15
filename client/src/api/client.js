import axios from 'axios'

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api',
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.request.use((config) => {
  if (config.skipSession) return config
  const token = sessionStorage.getItem('expenseiq_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const token = sessionStorage.getItem('expenseiq_token')
    if (error.response?.status === 401 && token
      && !error.config?.skipSession && error.config?.headers?.get('Authorization') === `Bearer ${token}`) {
      sessionStorage.removeItem('expenseiq_token')
      sessionStorage.removeItem('expenseiq_user')
      window.dispatchEvent(new Event('expenseiq:unauthorized'))
    }
    return Promise.reject(error)
  },
)
