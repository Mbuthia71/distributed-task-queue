import { useState, useEffect } from 'react'
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import Sidebar from './components/Sidebar'
import NotificationCenter from './components/NotificationCenter'
import ProtectedRoute from './components/ProtectedRoute'
import SplashScreen from './components/SplashScreen'
import TopProgressBar from './components/TopProgressBar'
import Login from './pages/Login'
import ClerkCallback, { AfterOAuth } from './pages/ClerkCallback'
import Join from './pages/Join'
import Dashboard from './pages/Dashboard'
import Deployments from './pages/Deployments'
import DeploymentDetail from './pages/DeploymentDetail'
import Pipelines from './pages/Pipelines'
import Domains from './pages/Domains'
import Email from './pages/Email'
import Team from './pages/Team'
import Billing from './pages/Billing'
import APIKeys from './pages/APIKeys'
import Settings from './pages/Settings'
import SMS from './pages/SMS'
import Infrastructure from './pages/Infrastructure'
import Monitoring from './pages/Monitoring'
import Console from './pages/Console'
import Workflows from './pages/Workflows'
import Support from './pages/Support'
import ConsolePreview from './pages/ConsolePreview'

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
    <div className="min-h-screen flex">
      <TopProgressBar />
      <Sidebar />
      <NotificationCenter />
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
          <Route path="/login"              element={<Login />} />
          <Route path="/auth"              element={<Login />} />
          <Route path="/auth/callback"     element={<ClerkCallback />} />
          <Route path="/auth/callback/done" element={<AfterOAuth />} />
          <Route path="/join"           element={<Join />} />
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard"   element={<Shell page={<Dashboard />} />} />
          <Route path="/deployments" element={<Shell page={<Deployments />} />} />
          <Route path="/deployments/:id" element={<Shell page={<DeploymentDetail />} />} />
          <Route path="/pipelines"   element={<Shell page={<Pipelines />} />} />
          <Route path="/workflows"   element={<Shell page={<Workflows />} />} />
          <Route path="/domains"        element={<Shell page={<Domains />} />} />
          <Route path="/infrastructure" element={<Shell page={<Infrastructure />} />} />
          <Route path="/monitoring"     element={<Shell page={<Monitoring />} />} />
          <Route path="/email"          element={<Shell page={<Email />} />} />
          <Route path="/sms"            element={<Shell page={<SMS />} />} />
          <Route path="/team"        element={<Shell page={<Team />} />} />
          <Route path="/billing"     element={<Shell page={<Billing />} />} />
          <Route path="/api-keys"    element={<Shell page={<APIKeys />} />} />
          <Route path="/settings"    element={<Shell page={<Settings />} />} />
          <Route path="/console"     element={<Shell page={<Console />} />} />
          <Route path="/support"         element={<Shell page={<Support />} />} />
          <Route path="/console-preview"  element={<ConsolePreview />} />
        </Routes>
      )}
    </>
  )
}
