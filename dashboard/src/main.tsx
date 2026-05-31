import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { ClerkProvider } from '@clerk/clerk-react'
import { AuthProvider } from './context/AuthContext'
import { ToastProvider } from './components/ui/Toast'
import App from './App'
import './index.css'

const CLERK_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY as string

// Wrap ClerkProvider with error boundary to prevent timeout from blocking the app
const root = ReactDOM.createRoot(document.getElementById('root')!)

try {
  root.render(
    <React.StrictMode>
      <BrowserRouter>
        <ClerkProvider 
          publishableKey={CLERK_KEY} 
          afterSignInUrl="/auth/callback" 
          afterSignUpUrl="/auth/callback"
          appearance={{ baseTheme: undefined }}
        >
          <AuthProvider>
            <ToastProvider>
              <App />
            </ToastProvider>
          </AuthProvider>
        </ClerkProvider>
      </BrowserRouter>
    </React.StrictMode>,
  )
} catch (err) {
  console.error('Failed to initialize app:', err)
  // Fallback: render app without Clerk
  root.render(
    <React.StrictMode>
      <BrowserRouter>
        <AuthProvider>
          <ToastProvider>
            <App />
          </ToastProvider>
        </AuthProvider>
      </BrowserRouter>
    </React.StrictMode>,
  )
}
