import { useState, useEffect } from 'react'
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import Sidebar from './components/Sidebar'
import ProtectedRoute from './components/ProtectedRoute'
import SplashScreen from './components/SplashScreen'
import Login from './pages/Login'
import ClerkCallback from './pages/ClerkCallback'
import Join from './pages/Join'
import Dashboard from './pages/Dashboard'
import Deployments from './pages/Deployments'
import Team from './pages/Team'
import Billing from './pages/Billing'
import APIKeys from './pages/APIKeys'
import Settings from './pages/Settings'

function PageWrapper({ children }: { children: React.ReactNode }) {
  const { pathname } = useLocation()
  return (
    <div key={pathname} className="page-enter">
      {children}
    </div>
  )
}

function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-canvas flex">
      <Sidebar />
      <main className="flex-1 p-4 sm:p-6 md:p-8 md:ml-56 min-h-screen max-w-full pb-20 md:pb-8">
        {children}
      </main>
    </div>
  )
}

function Shell({ page }: { page: React.ReactNode }) {
  return (
    <ProtectedRoute>
      <AppShell>
        <PageWrapper>{page}</PageWrapper>
      </AppShell>
    </ProtectedRoute>
  )
}

export default function App() {
  const [showSplash, setShowSplash] = useState(() => {
    return !sessionStorage.getItem('sc_splash_shown')
  })

  useEffect(() => {
    if (showSplash) sessionStorage.setItem('sc_splash_shown', '1')
  }, [showSplash])

  return (
    <>
      {showSplash && <SplashScreen onDone={() => setShowSplash(false)} />}
      {!showSplash && (
        <Routes>
          <Route path="/login"          element={<Login />} />
          <Route path="/auth/callback"  element={<ClerkCallback />} />
          <Route path="/join"           element={<Join />} />
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard"   element={<Shell page={<Dashboard />} />} />
          <Route path="/deployments" element={<Shell page={<Deployments />} />} />
          <Route path="/team"        element={<Shell page={<Team />} />} />
          <Route path="/billing"     element={<Shell page={<Billing />} />} />
          <Route path="/api-keys"    element={<Shell page={<APIKeys />} />} />
          <Route path="/settings"    element={<Shell page={<Settings />} />} />
        </Routes>
      )}
    </>
  )
}
