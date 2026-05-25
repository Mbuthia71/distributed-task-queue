import { SignIn } from '@clerk/clerk-react'

export default function Login() {
  return (
    <div className="min-h-screen bg-canvas flex flex-col items-center justify-center gap-8 p-4">
      <img src="/sav.png" alt="Savannah Cloud" className="h-10 w-auto object-contain" />
      <SignIn
        routing="hash"
        afterSignInUrl="/auth/callback"
        afterSignUpUrl="/auth/callback"
        appearance={{
          variables: {
            colorPrimary: '#1a1a1a',
            colorBackground: '#ffffff',
            colorText: '#1a1a1a',
            colorTextSecondary: '#6b7280',
            colorInputBackground: '#f9fafb',
            colorInputText: '#1a1a1a',
            borderRadius: '0.75rem',
            fontFamily: 'inherit',
          },
          elements: {
            card: 'shadow-card border border-border',
            headerTitle: 'font-black',
            formButtonPrimary: 'bg-ink hover:bg-ink/85 font-semibold',
          },
        }}
      />
      <p className="text-xs text-ink-disabled">
        © {new Date().getFullYear()} Savannah Cloud · A Siohioma Group Company
      </p>
    </div>
  )
}
