import { SignIn } from '@clerk/clerk-react'

export default function Login() {
  return (
    <div className="min-h-screen bg-canvas flex flex-col items-center justify-center gap-8 p-4">
      <img src="/sav.png" alt="Savannah Cloud" className="h-10 w-auto object-contain" />
      <div className="w-full max-w-md">
        <SignIn 
          appearance={{
            elements: {
              rootBox: 'w-full',
              card: 'rounded-lg border border-border bg-surface shadow-card',
              headerTitle: 'text-2xl font-black text-ink',
              headerSubtitle: 'text-ink-secondary',
              socialButtonsBlockButton: 'border-border hover:bg-surface-raised',
              formButtonPrimary: 'bg-accent hover:bg-accent-light',
              footerActionLink: 'text-accent hover:text-accent-light',
              dividerLine: 'bg-border',
              dividerText: 'text-ink-tertiary',
              formFieldLabel: 'text-ink font-medium',
              formFieldInput: 'border-border focus:border-accent',
              formFieldInputShowPasswordButton: 'text-ink-tertiary',
              identifierMobileList: 'border-border',
              identifierMobileListItem: 'hover:bg-surface-raised',
            },
          }}
          redirectUrl="/auth/callback"
        />
      </div>
      <p className="text-xs text-ink-disabled">
        © {new Date().getFullYear()} Savannah Cloud · A Siohioma Group Company
      </p>
    </div>
  )
}
