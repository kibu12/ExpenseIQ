import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import AppLayout from './components/AppLayout'
import { Loading } from './components/Feedback'
import { AuthProvider } from './context/AuthContext'
import { useAuth } from './context/auth'
import Budgets from './pages/Budgets'
import Login from './pages/Login'
import Register from './pages/Register'
import Transactions from './pages/Transactions'

const Dashboard = lazy(() => import('./pages/Dashboard'))

function ProtectedRoutes() {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <Loading label="Restoring your session..." />
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />
  return <Outlet />
}

function AuthRoute({ children }) {
  const { user, loading } = useAuth()
  if (loading) return <Loading label="Restoring your session..." />
  return user ? <Navigate to="/dashboard" replace /> : children
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<AuthRoute><Login /></AuthRoute>} />
      <Route path="/register" element={<AuthRoute><Register /></AuthRoute>} />
      <Route element={<ProtectedRoutes />}>
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={
            <Suspense fallback={<Loading label="Loading your dashboard..." />}>
              <Dashboard />
            </Suspense>
          } />
          <Route path="/transactions" element={<Transactions />} />
          <Route path="/budgets" element={<Budgets />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  )
}
