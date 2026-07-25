import { createRootRoute, Outlet } from '@tanstack/react-router'
import { ClerkProvider, useAuth, SignIn } from '@clerk/clerk-react'
import Sidebar from '@/components/Sidebar'

const clerkPubKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY

export const Route = createRootRoute({
  component: RootComponent,
})

function RootComponent() {
  if (!clerkPubKey) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="text-center">
          <h1 className="text-xl font-semibold text-gray-900">Configuration Error</h1>
          <p className="mt-2 text-sm text-gray-500">VITE_CLERK_PUBLISHABLE_KEY is not set</p>
        </div>
      </div>
    )
  }

  return (
    <ClerkProvider publishableKey={clerkPubKey}>
      <AppLayout />
    </ClerkProvider>
  )
}

function AppLayout() {
  const { isSignedIn, isLoaded } = useAuth()

  if (!isLoaded) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-500 border-t-transparent" />
      </div>
    )
  }

  if (!isSignedIn) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <SignIn fallbackRedirectUrl="/" />
      </div>
    )
  }

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar />
      <main className="flex-1 md:ml-56 p-6">
        <Outlet />
      </main>
    </div>
  )
}
