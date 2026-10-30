'use client'

import { useState, type FormEvent } from 'react'
import { KeyRound, LogOut } from 'lucide-react'
import { api } from '@/lib/admin/api'
import { formatDateTime } from '@/lib/admin/format'
import { useAdmin } from '../../AdminContext'
import { Badge } from '../../ui/Badge'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { TextField } from '../../ui/Inputs'
import { FormSection } from '../../ui/Layout'
import { useToast } from '../../ui/Toast'
import UserAvatar from '../../ui/UserAvatar'
import MfaSettings from '../MfaSettings'

/** Settings → Account: the signed-in user's own sign-in details. */
export default function AccountSettings() {
  const { me, setMe, logout } = useAdmin()
  const toast = useToast()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [repeat, setRepeat] = useState('')
  const [busy, setBusy] = useState(false)
  const mismatch = repeat.length > 0 && next !== repeat

  const change = async (event: FormEvent) => {
    event.preventDefault()
    if (next !== repeat) {
      toast.error('Not changed', 'The new access codes do not match.')
      return
    }
    setBusy(true)
    try {
      setMe((await api.changeAccessCode(current, next)).user)
      setCurrent('')
      setNext('')
      setRepeat('')
      toast.success('Access code changed', 'Your other sessions were signed out.')
    } catch (err) {
      toast.error('Not changed', (err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <FormSection title="Your account" description="The identity attached to everything you change in the admin.">
        <Card className="flex items-center gap-4 p-5">
          <UserAvatar user={me} className="h-12 w-12 text-sm" />
          <div className="min-w-0">
            <p className="text-base font-semibold text-slate-900 dark:text-white">{me.displayName}</p>
            <p className="truncate text-sm text-slate-500 dark:text-slate-400">{[me.title, `@${me.login}`, me.email].filter(Boolean).join(' · ')}</p>
            {me.lastLoginAt && <p className="mt-1 text-xs text-slate-400">Signed in {formatDateTime(me.lastLoginAt)}</p>}
          </div>
        </Card>
      </FormSection>

      <FormSection
        title="Access code"
        description={me.usesServerAccessCode ? 'You still sign in with the server-configured access code. Set a personal one so the server code is no longer needed.' : 'Your personal access code. Changing it signs out your other sessions.'}
      >
        <Card>
          <form onSubmit={change} className="space-y-4 p-5">
            <TextField label="Current access code" type="password" autoComplete="current-password" value={current} onChange={e => setCurrent(e.target.value)} />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField label="New access code (12+ characters)" type="password" autoComplete="new-password" value={next} onChange={e => setNext(e.target.value)} />
              <TextField label="Repeat new access code" type="password" autoComplete="new-password" value={repeat} onChange={e => setRepeat(e.target.value)} error={mismatch ? 'The two codes do not match.' : null} />
            </div>
            <div className="flex justify-end border-t border-slate-100 pt-4 dark:border-white/[0.06]">
              <Button type="submit" variant="primary" icon={<KeyRound className="h-4 w-4" />} loading={busy} disabled={!current || next.length < 12 || !repeat || mismatch}>
                Change access code
              </Button>
            </div>
          </form>
        </Card>
      </FormSection>

      <FormSection title="Two-factor authentication" description="Require a rotating code from an authenticator app after the access code. It belongs to your account only.">
        <MfaSettings />
      </FormSection>

      <FormSection title="Session" description="Sessions end after 12 hours of inactivity.">
        <Card className="flex flex-wrap items-center gap-3 p-4">
          <span className="min-w-0 flex-1 text-sm text-slate-600 dark:text-slate-300">
            Signed in as {me.displayName} <Badge tone="green">Active</Badge>
          </span>
          <Button variant="secondary" icon={<LogOut className="h-4 w-4" />} onClick={logout}>
            Log out
          </Button>
        </Card>
      </FormSection>
    </div>
  )
}
