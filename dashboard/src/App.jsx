import { Routes, Route, Navigate } from 'react-router-dom'
import Nav from './components/Nav'
import ProtectedRoute from './components/ProtectedRoute'
import Dashboard from './pages/Dashboard'
import Deployments from './pages/Deployments'
import Health from './pages/Health'
import Login from './pages/Login'
import APIKeys from './pages/APIKeys'
import Usage from './pages/Usage'
import Templates from './pages/Templates'
import JobDetail from './pages/JobDetail'
import Team from './pages/Team'
import Integrations from './pages/Integrations'
import Join from './pages/Join'

function AppShell({ children }) {
  return (
    <div className="min-h-screen bg-gray-50">
      <Nav />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        {children}
      </main>
    </div>
  )
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="/dashboard" element={
        <ProtectedRoute><AppShell><Dashboard /></AppShell></ProtectedRoute>
      } />
      <Route path="/deployments" element={
        <ProtectedRoute><AppShell><Deployments /></AppShell></ProtectedRoute>
      } />
      <Route path="/health" element={
        <ProtectedRoute><AppShell><Health /></AppShell></ProtectedRoute>
      } />
      <Route path="/api-keys" element={
        <ProtectedRoute><AppShell><APIKeys /></AppShell></ProtectedRoute>
      } />
      <Route path="/usage" element={
        <ProtectedRoute><AppShell><Usage /></AppShell></ProtectedRoute>
      } />
      <Route path="/templates" element={
        <ProtectedRoute><AppShell><Templates /></AppShell></ProtectedRoute>
      } />
      <Route path="/jobs/:id" element={
        <ProtectedRoute><AppShell><JobDetail /></AppShell></ProtectedRoute>
      } />
      <Route path="/team" element={
        <ProtectedRoute><AppShell><Team /></AppShell></ProtectedRoute>
      } />
      <Route path="/integrations" element={
        <ProtectedRoute><AppShell><Integrations /></AppShell></ProtectedRoute>
      } />
      <Route path="/join" element={<Join />} />
    </Routes>
  )
}
