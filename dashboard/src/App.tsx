import { Routes, Route, Navigate } from 'react-router-dom'
import Sidebar from './components/Sidebar'
import ProtectedRoute from './components/ProtectedRoute'
import Login from './pages/Login'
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

function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-gray-50 flex">
      <Sidebar />
      <main className="ml-60 flex-1 p-8 min-h-screen">
        {children}
      </main>
    </div>
  )
}

function Shell({ page }: { page: React.ReactNode }) {
  return (
    <ProtectedRoute>
      <AppShell>{page}</AppShell>
    </ProtectedRoute>
  )
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/join" element={<Join />} />
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="/dashboard" element={<Shell page={<Dashboard />} />} />
      <Route path="/deployments" element={<Shell page={<Deployments />} />} />
      <Route path="/pipelines" element={<Shell page={<Pipelines />} />} />
      <Route path="/domains" element={<Shell page={<Domains />} />} />
      <Route path="/email" element={<Shell page={<Email />} />} />
      <Route path="/team" element={<Shell page={<Team />} />} />
      <Route path="/billing" element={<Shell page={<Billing />} />} />
      <Route path="/api-keys" element={<Shell page={<APIKeys />} />} />
      <Route path="/settings" element={<Shell page={<Settings />} />} />
    </Routes>
  )
}
