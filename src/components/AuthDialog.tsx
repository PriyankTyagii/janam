import { useEffect, useRef, useState } from 'react'
import { authMessage, resetPassword, signInEmail, signInGoogle, signUpEmail } from '../services/auth'

type Mode = 'signin' | 'signup'

export function AuthDialog({ mode, onClose, onSwitch }: { mode: Mode; onClose: () => void; onSwitch: (m: Mode) => void }) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<{ field: 'email' | 'password' | 'form'; text: string } | null>(null)
  const [notice, setNotice] = useState('')
  const first = useRef<HTMLInputElement>(null)
  const signup = mode === 'signup'

  useEffect(() => {
    first.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, mode])

  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    setError(null)
    setNotice('')
    try {
      await fn()
    } catch (err) {
      const text = authMessage(err)
      const code = (err as { code?: string })?.code ?? ''
      if (text) setError({ field: code.includes('email') ? 'email' : code.includes('password') ? 'password' : 'form', text })
    } finally {
      setBusy(false)
    }
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.includes('@')) return setError({ field: 'email', text: 'Enter a full email address, like name@hospital.in.' })
    if (password.length < 6) return setError({ field: 'password', text: 'Use at least 6 characters for the password.' })
    void run(() => (signup ? signUpEmail(name, email, password) : signInEmail(email, password)))
  }

  const fieldErr = (f: 'email' | 'password') =>
    error?.field === f ? <p className="mt-1 text-[14px] font-medium text-crit" role="alert">{error.text}</p> : null

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#0b2118]/45 backdrop-blur-[2px] sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={signup ? 'Create your account' : 'Sign in'}
        data-testid="auth-dialog"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-[28px] border border-line bg-paper p-6 shadow-2xl sm:rounded-[28px]"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-[1.5rem] font-bold">{signup ? 'Create your account' : 'Sign in to your ward'}</h2>
            <p className="mt-1 text-[15px] text-ink-2">{signup ? 'Your name is stamped on every entry you record.' : 'Welcome back.'}</p>
          </div>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Close</button>
        </div>

        <button type="button" className="btn btn-secondary mt-5 w-full !min-h-12" disabled={busy} onClick={() => void run(signInGoogle)} data-testid="google-signin">
          <svg viewBox="0 0 48 48" className="size-5" aria-hidden>
            <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.8 6C12.3 13.5 17.7 9.5 24 9.5z" />
            <path fill="#4285F4" d="M46.1 24.6c0-1.6-.1-3.1-.4-4.6H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.5 5.8c4.4-4 6.8-10 6.8-17.1z" />
            <path fill="#FBBC05" d="M10.4 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.2.8-4.7l-7.8-6C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.7l7.8-6z" />
            <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.8 2.3-8.4 2.3-6.3 0-11.7-4-13.6-9.8l-7.8 6C6.6 42.6 14.6 48 24 48z" />
          </svg>
          Continue with Google
        </button>

        <div className="my-5 flex items-center gap-3 text-[13px] text-ink-2" aria-hidden>
          <span className="h-px flex-1 bg-line" />or use email<span className="h-px flex-1 bg-line" />
        </div>

        <form onSubmit={submit} noValidate className="space-y-4">
          {signup && (
            <label className="block">
              <span className="font-semibold">Your name</span>
              <input ref={first} className="field mt-1" autoComplete="name" placeholder="Sister Meena" value={name} onChange={(e) => setName(e.target.value)} data-testid="auth-name" />
            </label>
          )}
          <label className="block">
            <span className="font-semibold">Email</span>
            <input ref={signup ? undefined : first} className="field mt-1" type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={error?.field === 'email'} data-testid="auth-email" />
            {fieldErr('email')}
          </label>
          <label className="block">
            <span className="font-semibold">Password</span>
            <input className="field mt-1" type="password" autoComplete={signup ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} aria-invalid={error?.field === 'password'} data-testid="auth-password" />
            {fieldErr('password')}
          </label>
          {error?.field === 'form' && <p className="text-[14px] font-medium text-crit" role="alert">{error.text}</p>}
          {notice && <p className="text-[14px] font-medium text-ok" role="status">{notice}</p>}
          <button type="submit" className="btn btn-primary w-full !min-h-12" disabled={busy} data-testid="auth-submit">
            {busy ? 'Please wait…' : signup ? 'Create account' : 'Sign in'}
          </button>
        </form>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[15px]">
          <button type="button" className="font-semibold text-brand underline-offset-4 hover:underline" onClick={() => { setError(null); onSwitch(signup ? 'signin' : 'signup') }}>
            {signup ? 'I already have an account' : 'Create an account'}
          </button>
          {!signup && (
            <button
              type="button"
              className="text-ink-2 underline-offset-4 hover:underline"
              onClick={() =>
                email.includes('@')
                  ? void run(async () => {
                      await resetPassword(email)
                      setNotice('Check your email for a link to reset your password.')
                    })
                  : setError({ field: 'email', text: 'Enter your email first, then tap Forgot password.' })
              }
            >
              Forgot password
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
