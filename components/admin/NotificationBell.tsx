'use client'

import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { Bell, BellOff, CalendarClock, ClipboardCheck, PhoneCall, TriangleAlert } from 'lucide-react'
import { api } from '@/lib/admin/api'
import { formatRelative } from '@/lib/admin/format'
import type { AppNotification, NotificationSnapshot } from '@/lib/admin/types'
import { useAdmin } from './AdminContext'
import { useOpenAgendaLink } from './sections/agenda/AgendaParts'
import { IconButton } from './ui/Button'
import Popover from './ui/Popover'
import { cx, focusRing, popoverSurface } from './ui/styles'

const POLL_MS = 60_000

const TYPE_ICON: Record<AppNotification['type'], typeof Bell> = {
  task_assigned: ClipboardCheck,
  task_due: CalendarClock,
  task_overdue: TriangleAlert,
  lead_followup: PhoneCall
}

/** Bell with unread count and a compact list. Polls modestly; reminders only update while an admin is signed in. */
export default function NotificationBell() {
  const { route } = useAdmin()
  const open = useOpenAgendaLink()
  const anchorRef = useRef<HTMLButtonElement>(null)
  const panelId = useId()
  const [snapshot, setSnapshot] = useState<NotificationSnapshot | null>(null)
  const [failed, setFailed] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [now, setNow] = useState(() => Date.now())

  const refresh = useCallback(async (force = false) => {
    if (document.visibilityState === 'hidden') return
    try {
      setSnapshot(await api.notifications(force))
      setFailed(false)
      setNow(Date.now())
    } catch {
      setFailed(true)
    }
  }, [])

  // Initial load, then every minute while the tab is visible and whenever it regains focus.
  useEffect(() => {
    const first = window.setTimeout(() => refresh(), 0)
    const timer = window.setInterval(() => refresh(), POLL_MS)
    const wake = () => document.visibilityState === 'visible' && refresh()
    document.addEventListener('visibilitychange', wake)
    window.addEventListener('focus', wake)
    return () => {
      window.clearTimeout(first)
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', wake)
      window.removeEventListener('focus', wake)
    }
  }, [refresh])

  // Refresh on navigation too, so something assigned elsewhere shows up when moving around.
  const routeKey = `${route.section}?${route.params.toString()}`
  useEffect(() => {
    const timer = window.setTimeout(() => refresh(), 400)
    return () => window.clearTimeout(timer)
  }, [routeKey, refresh])

  const close = useCallback(() => {
    setExpanded(false)
    anchorRef.current?.focus()
  }, [])

  const unread = snapshot?.unread ?? 0
  const items = snapshot?.items ?? []

  const markRead = async (item: AppNotification) => {
    if (item.read) return
    setSnapshot(prev => (prev ? { ...prev, unread: Math.max(0, prev.unread - 1), items: prev.items.map(i => (i.id === item.id ? { ...i, read: true } : i)) } : prev))
    try {
      setSnapshot(await api.markNotificationsRead([item.id]))
    } catch {
      refresh()
    }
  }

  const markAll = async () => {
    setSnapshot(prev => (prev ? { ...prev, unread: 0, items: prev.items.map(i => ({ ...i, read: true })) } : prev))
    try {
      setSnapshot(await api.markAllNotificationsRead())
    } catch {
      refresh()
    }
  }

  const go = (item: AppNotification) => {
    markRead(item)
    setExpanded(false)
    open(item.link)
  }

  return (
    <>
      <IconButton
        ref={anchorRef}
        label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
        aria-haspopup="dialog"
        aria-expanded={expanded}
        aria-controls={expanded ? panelId : undefined}
        onClick={() => {
          setExpanded(value => !value)
          if (!expanded) refresh(true)
        }}
        className="relative"
      >
        <Bell className="h-4 w-4" />
        {unread > 0 && (
          <span aria-hidden="true" className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--brand-blue)] px-1 text-[10px] font-semibold leading-none text-white dark:bg-[var(--brand-gold)] dark:text-slate-950">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </IconButton>
      <Popover anchorRef={anchorRef} open={expanded} onClose={close} align="end" minWidth={340} className={cx(popoverSurface, 'w-[min(24rem,calc(100vw-1.5rem))] overflow-hidden p-0')} id={panelId} role="dialog" ariaLabel="Notifications">
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3 dark:border-white/[0.07]">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Notifications</h2>
          <button type="button" onClick={markAll} disabled={!unread} className={cx('cursor-pointer rounded-md px-1.5 py-0.5 text-xs font-medium text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-300 dark:hover:bg-white/[0.07]', focusRing)}>
            Mark all as read
          </button>
        </div>
        {items.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-10 text-center">
            <BellOff aria-hidden="true" className="h-5 w-5 text-slate-400" />
            <p className="mt-2 text-sm font-medium text-slate-900 dark:text-white">You’re all caught up</p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Assigned tasks, due dates and follow-ups for you appear here.</p>
          </div>
        ) : (
          <ul className="max-h-[min(26rem,60vh)] divide-y divide-slate-100 overflow-y-auto dark:divide-white/[0.06]">
            {items.map(item => {
              const Icon = TYPE_ICON[item.type]
              return (
                <li key={item.id}>
                  <button type="button" onClick={() => go(item)} className={cx('flex w-full cursor-pointer items-start gap-3 px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-white/[0.04]', focusRing)}>
                    <span className={cx('mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg', item.type === 'task_overdue' ? 'bg-red-50 text-red-600 dark:bg-red-400/10 dark:text-red-300' : 'bg-slate-100 text-slate-600 dark:bg-white/[0.07] dark:text-slate-300')}>
                      <Icon aria-hidden="true" className="h-3.5 w-3.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={cx('block truncate text-sm', item.read ? 'text-slate-600 dark:text-slate-300' : 'font-semibold text-slate-900 dark:text-white')}>
                        {!item.read && <span className="sr-only">Unread: </span>}
                        {item.title}
                      </span>
                      <span className="block truncate text-xs text-slate-500 dark:text-slate-400">{item.body}</span>
                      <span className="mt-0.5 block text-[11px] text-slate-400 dark:text-slate-500">{formatRelative(item.at, now)}</span>
                    </span>
                    {!item.read && <span aria-hidden="true" className="mt-2 h-2 w-2 shrink-0 rounded-full bg-[var(--brand-blue)] dark:bg-[var(--brand-gold)]" />}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
        <p className="border-t border-slate-100 px-4 py-2 text-[11px] text-slate-400 dark:border-white/[0.07] dark:text-slate-500" role="status">
          {failed ? 'Couldn’t refresh just now. Retrying automatically.' : 'Updates while you are signed in to the admin.'}
        </p>
      </Popover>
    </>
  )
}
