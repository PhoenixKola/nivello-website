'use client'

import { useState, type FormEvent } from 'react'
import Image from 'next/image'
import { ArrowLeft, Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react'
import { api, ApiError } from '@/lib/admin/api'
import { Button } from './ui/Button'
import { canvas, cx, fieldBase, focusRing, surface } from './ui/styles'
import AdminThemeToggle from './AdminThemeToggle'

export default function LoginScreen({
  onSuccess,
  notice,
  initialMfaRequired = false
}: {
  onSuccess: (csrf: string) => void
  notice?: string | null
  initialMfaRequired?: boolean
}) {
  const [step, setStep] = useState<'access' | 'mfa'>(initialMfaRequired ? 'mfa' : 'access')
  const [identifier, setIdentifier] = useState('')
  const [code, setCode] = useState('')
  const [remember, setRemember] = useState(false)
  const [visible, setVisible] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const value = code.trim()
    if (!value || busy || (step === 'access' && !identifier.trim())) return
    setBusy(true)
    setError(null)
    try {
      const result = step === 'access' ? await api.login(identifier.trim(), code, remember) : await api.verifyMfa(value)
      if (result.authenticated && result.csrfToken) {
        onSuccess(result.csrfToken)
      } else if (result.mfaRequired) {
        setStep('mfa')
        setCode('')
        setVisible(false)
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not sign in.')
      if (err instanceof ApiError && err.code === 'MFA_RESTART_REQUIRED') {
        setStep('access')
        setCode('')
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <main id="main-content" className={cx('relative flex min-h-screen items-center justify-center px-4 py-10', canvas)}>
      <div className="absolute right-4 top-4">
        <AdminThemeToggle />
      </div>
      <div className="admin-pop-in relative w-full max-w-sm">
        <div className={cx(surface, '!rounded-2xl p-7 shadow-[0_24px_60px_-36px_rgba(15,23,42,0.35)] dark:shadow-[0_24px_60px_-30px_rgba(0,0,0,0.8)] sm:p-8')}>
          <Image src="/nivello-logo-text-light.svg" alt="Nivello" width={160} height={46} priority className="h-auto w-[132px] dark:hidden" />
          <Image src="/nivello-logo-text.svg" alt="Nivello" width={160} height={46} priority className="hidden h-auto w-[132px] dark:block" />
          <div className="mt-7 flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-blue/10 text-brand-blue dark:bg-brand-gold/15 dark:text-brand-gold">
              {step === 'access' ? <Lock aria-hidden="true" className="h-3.5 w-3.5" /> : <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5" />}
            </span>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">{step === 'access' ? 'Internal workspace' : 'Security check'}</p>
          </div>
          <h1 className="mt-3 text-[22px] font-semibold tracking-[-0.02em] text-slate-900 sm:text-2xl dark:text-white">{step === 'access' ? 'Sign in to Nivello Admin' : 'Verify it’s you'}</h1>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
            {step === 'access' ? 'Sign in with your own account.' : 'Enter the current code from your authenticator app, or use a recovery code.'}
          </p>

          {notice && step === 'access' && (
            <p role="status" className="mt-5 rounded-lg bg-amber-50 px-3 py-2.5 text-xs text-amber-800 dark:bg-amber-400/10 dark:text-amber-200">
              {notice}
            </p>
          )}

          <form onSubmit={submit} className="mt-6" noValidate>
            {step === 'access' && (
              <div className="mb-4">
                <label htmlFor="identifier" className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Username or email
                </label>
                <input
                  id="identifier"
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  autoFocus
                  value={identifier}
                  onChange={event => setIdentifier(event.target.value)}
                  aria-invalid={error ? true : undefined}
                  className={cx(fieldBase, 'h-11 text-[15px]', error && 'border-red-400 dark:border-red-400/60')}
                />
              </div>
            )}
            <label htmlFor="access-code" className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
              {step === 'access' ? 'Access code' : 'Authenticator or recovery code'}
            </label>
            <div className="relative">
              <input
                id="access-code"
                type={step === 'access' && !visible ? 'password' : 'text'}
                autoComplete={step === 'access' ? 'current-password' : 'one-time-code'}
                autoFocus={step === 'mfa'}
                value={code}
                onChange={event => setCode(event.target.value)}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? 'login-error' : undefined}
                className={cx(fieldBase, 'h-11 text-[15px]', step === 'access' && 'pr-11', error && 'border-red-400 dark:border-red-400/60')}
              />
              {step === 'access' && (
                <button
                  type="button"
                  onClick={() => setVisible(value => !value)}
                  aria-label={visible ? 'Hide access code' : 'Show access code'}
                  aria-pressed={visible}
                  className={cx('absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white', focusRing)}
                >
                  {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              )}
            </div>
            <p id="login-error" role="alert" className="mt-2 min-h-5 text-xs text-red-600 dark:text-red-300">
              {error}
            </p>
            {step === 'access' && (
              <label className="mt-1 flex min-h-9 cursor-pointer items-center gap-2.5 text-sm text-slate-600 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={event => setRemember(event.target.checked)}
                  className={cx('h-4 w-4 cursor-pointer accent-brand-blue dark:accent-brand-gold', focusRing)}
                />
                Keep me signed in for 14 days
              </label>
            )}
            <Button type="submit" variant="primary" size="lg" loading={busy} disabled={!code.trim() || (step === 'access' && !identifier.trim())} className="mt-2 w-full">
              {step === 'access' ? 'Sign in' : 'Verify and continue'}
            </Button>
            {step === 'mfa' && (
              <Button
                type="button"
                variant="ghost"
                icon={<ArrowLeft className="h-4 w-4" />}
                className="mt-2 w-full"
                onClick={async () => {
                  await api.logout().catch(() => undefined)
                  setStep('access')
                  setCode('')
                  setError(null)
                }}
              >
                Back to sign in
              </Button>
            )}
          </form>
        </div>
        <p className="mt-5 text-center text-xs text-slate-400 dark:text-slate-500">Private area. Access is logged per session.</p>
      </div>
    </main>
  )
}
