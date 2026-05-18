import { Routes, Route, Navigate } from 'react-router-dom'
import Nav from './components/Nav'
import ProtectedRoute from './components/ProtectedRoute'
import Dashboard from './pages/Dashboard'
import Deployments from './pages/Deployments'
import Health from './pages/Health'
import Login from './pages/Login'
import APIKeys from './pages/APIKeys'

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
    </Routes>
  )
}
