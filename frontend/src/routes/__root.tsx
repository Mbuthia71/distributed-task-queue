import { createRootRoute, Outlet } from '@tanstack/react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ClerkProvider, useAuth } from '@clerk/clerk-react'
import Sidebar from '@/components/Sidebar'

const clerkPubKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY

export const Route = createRootRoute({
  component: RootComponent,
})

function RootComponent() {
  if (!clerkPubKey) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="text-center">
          <h1 className="text-xl font-semibold text-foreground">Configuration Error</h1>
          <p className="mt-2 text-sm text-muted-foreground">VITE_CLERK_PUBLISHABLE_KEY is not set</p>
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
  const { isSignedIn } = useAuth()

  return (
    <div className="flex min-h-screen">
      {isSignedIn && <Sidebar />}
      <main className="flex-1 md:ml-56">
        <Outlet />
      </main>
    </div>
  )
}
