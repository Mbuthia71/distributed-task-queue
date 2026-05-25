import { useState, useEffect } from 'react'
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { ClerkProvider } from '@clerk/clerk-react'
import Sidebar from './components/Sidebar'
import ProtectedRoute from './components/ProtectedRoute'
import SplashScreen from './components/SplashScreen'
import Login from './pages/Login'
import ClerkCallback from './pages/ClerkCallback'
import Join from './pages/Join'
import Dashboard from './pages/Dashboard'
import Deployments from './pages/Deployments'
import Pipelines from './pages/Pipelines'
import Domains from './pages/Domains'
import Email from './pages/Email'
import Team from './pages/Team'
import Billing from './pages/Billing'
import APIKeys from './pages/APIKeys'
import Settings from './pages/Settings'
import SMS from './pages/SMS'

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
      <main className="ml-56 flex-1 p-8 min-h-screen max-w-full">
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

const CLERK_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY as string

export default function App() {
  const [showSplash, setShowSplash] = useState(() => {
    return !sessionStorage.getItem('sc_splash_shown')
  })

  useEffect(() => {
    if (showSplash) sessionStorage.setItem('sc_splash_shown', '1')
  }, [showSplash])

  return (
    <ClerkProvider publishableKey={CLERK_KEY} afterSignInUrl="/auth/callback" afterSignUpUrl="/auth/callback">
      {showSplash && <SplashScreen onDone={() => setShowSplash(false)} />}
      {!showSplash && (
        <Routes>
          <Route path="/login"          element={<Login />} />
          <Route path="/auth/callback"  element={<ClerkCallback />} />
          <Route path="/join"           element={<Join />} />
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard"   element={<Shell page={<Dashboard />} />} />
          <Route path="/deployments" element={<Shell page={<Deployments />} />} />
          <Route path="/pipelines"   element={<Shell page={<Pipelines />} />} />
          <Route path="/domains"     element={<Shell page={<Domains />} />} />
          <Route path="/email"       element={<Shell page={<Email />} />} />
          <Route path="/sms"         element={<Shell page={<SMS />} />} />
          <Route path="/team"        element={<Shell page={<Team />} />} />
          <Route path="/billing"     element={<Shell page={<Billing />} />} />
          <Route path="/api-keys"    element={<Shell page={<APIKeys />} />} />
          <Route path="/settings"    element={<Shell page={<Settings />} />} />
        </Routes>
      )}
    </ClerkProvider>
  )
}
