import { useState, useEffect } from 'react'
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import Sidebar from './components/Sidebar'
import ProtectedRoute from './components/ProtectedRoute'
import SplashScreen from './components/SplashScreen'
import Login from './pages/Login'
import ClerkCallback from './pages/ClerkCallback'
import Join from './pages/Join'
import DashboardHome from './pages/DashboardHome'
import DeploymentsPage from './pages/DeploymentsPage'
import Pipelines from './pages/Pipelines'
import Domains from './pages/Domains'
import Email from './pages/Email'
import Team from './pages/Team'
import BillingPage from './pages/BillingPage'
import APIKeysPage from './pages/APIKeysPage'
import SettingsPage from './pages/SettingsPage'
import SMS from './pages/SMS'
import InfrastructurePage from './pages/InfrastructurePage'
import MonitoringPage from './pages/MonitoringPage'
import Console from './pages/Console'
import Support from './pages/Support'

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
          <Route path="/dashboard"   element={<Shell page={<DashboardHome />} />} />
          <Route path="/deployments" element={<Shell page={<DeploymentsPage />} />} />
          <Route path="/pipelines"   element={<Shell page={<Pipelines />} />} />
          <Route path="/domains"        element={<Shell page={<Domains />} />} />
          <Route path="/infrastructure" element={<Shell page={<InfrastructurePage />} />} />
          <Route path="/monitoring"     element={<Shell page={<MonitoringPage />} />} />
          <Route path="/email"          element={<Shell page={<Email />} />} />
          <Route path="/sms"            element={<Shell page={<SMS />} />} />
          <Route path="/team"        element={<Shell page={<Team />} />} />
          <Route path="/billing"     element={<Shell page={<BillingPage />} />} />
          <Route path="/api-keys"    element={<Shell page={<APIKeysPage />} />} />
          <Route path="/settings"    element={<Shell page={<SettingsPage />} />} />
          <Route path="/console"     element={<Shell page={<Console />} />} />
          <Route path="/support"     element={<Shell page={<Support />} />} />
        </Routes>
      )}
    </>
  )
}
