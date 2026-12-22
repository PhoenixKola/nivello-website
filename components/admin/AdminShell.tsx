'use client'

import { useEffect, useState, type ComponentType } from 'react'
import dynamic from 'next/dynamic'
import Image from 'next/image'
import { ChevronDown, Loader2, LogOut, Menu as MenuIcon, UserRound, X } from 'lucide-react'
import type { AdminSection } from '@/lib/admin/hooks'
import { useAdmin } from './AdminContext'
import AdminThemeToggle from './AdminThemeToggle'
import CommandPalette, { SearchTrigger } from './CommandPalette'
import NotificationBell from './NotificationBell'
import { AREA_GROUPS, areaFor, LEADFORGE_TABS, SECTION_TITLES, type AreaId } from './navigation'
import LeadDrawer from './sections/LeadDrawer'
import Dashboard from './sections/Dashboard'
import { IconButton } from './ui/Button'
import LocalNav from './ui/LocalNav'
import { Menu } from './ui/Listbox'
import { canvas, cx, focusRing } from './ui/styles'
import UserAvatar from './ui/UserAvatar'

function SectionLoading() {
  return (
    <div role="status" aria-label="Loading" className="flex min-h-[40vh] items-center justify-center">
      <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin text-slate-400" />
    </div>
  )
}

// The Overview is the landing screen and ships with the shell; every other section loads when first opened.
const LeadsPage = dynamic(() => import('./sections/LeadsPage'), { loading: SectionLoading })

/** Screens that exist; sidebar areas without a screen are not shown. */
const VIEWS: Partial<Record<AdminSection, ComponentType>> = {
  dashboard: Dashboard,
  find: dynamic(() => import('./sections/FindLeads'), { loading: SectionLoading }),
  followups: dynamic(() => import('./sections/FollowUps'), { loading: SectionLoading }),
  duplicates: dynamic(() => import('./sections/DuplicateReview'), { loading: SectionLoading }),
  history: dynamic(() => import('./sections/DiscoveryHistory'), { loading: SectionLoading }),
  insights: dynamic(() => import('./sections/LeadInsights'), { loading: SectionLoading }),
  analytics: dynamic(() => import('./sections/Analytics'), { loading: SectionLoading }),
  health: dynamic(() => import('./sections/SiteHealth'), { loading: SectionLoading }),
  inbox: dynamic(() => import('./sections/Inbox'), { loading: SectionLoading }),
  calendar: dynamic(() => import('./sections/Calendar'), { loading: SectionLoading }),
  projects: dynamic(() => import('./sections/Projects'), { loading: SectionLoading }),
  proposals: dynamic(() => import('./sections/Proposals'), { loading: SectionLoading }),
  clients: dynamic(() => import('./sections/clients/Clients'), { loading: SectionLoading }),
  settings: dynamic(() => import('./sections/Settings'), { loading: SectionLoading })
}

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const { route, navigate, health, openBatches } = useAdmin()
  const activeArea = areaFor(route.section).id
  const badge = (area: AreaId) => {
    if (area === 'leadforge') return openBatches.length + (health?.counts.pendingDuplicates ?? 0) || null
    if (area === 'inbox') return health?.counts.newInquiries || null
    if (area === 'health') return health?.counts.siteIssues || null
    return null
  }
  return (
    <div className="space-y-6">
      {AREA_GROUPS.map(group => {
        const areas = group.areas.filter(area => area.home === 'leads' || VIEWS[area.home])
        if (!areas.length) return null
        return (
          <div key={group.label}>
            {!(areas.length === 1 && areas[0].label === group.label) && <p className="mb-1 px-2.5 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-slate-400 dark:text-slate-500">{group.label}</p>}
            <ul className="space-y-px">
              {areas.map(area => {
                const active = activeArea === area.id
                const count = badge(area.id)
                return (
                  <li key={area.id}>
                    <a
                      href={`#/${area.home}`}
                      onClick={() => {
                        navigate(area.home)
                        onNavigate?.()
                      }}
                      aria-current={active ? 'page' : undefined}
                      className={cx(
                        'group flex h-8 items-center gap-2.5 rounded-md px-2.5 text-[13px] font-medium transition-colors',
                        active
                          ? 'bg-slate-900/[0.06] text-slate-900 dark:bg-white/[0.08] dark:text-white'
                          : 'text-slate-600 hover:bg-slate-900/[0.04] hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.05] dark:hover:text-white',
                        focusRing
                      )}
                    >
                      <area.icon className={cx('h-4 w-4 shrink-0', active ? 'text-brand-blue dark:text-brand-gold' : 'text-slate-400 group-hover:text-slate-600 dark:text-slate-500 dark:group-hover:text-slate-300')} />
                      <span className="flex-1 truncate">{area.label}</span>
                      {count !== null && (
                        <span className="min-w-[1.25rem] rounded-full bg-slate-900/[0.07] px-1.5 text-center text-[10.5px] font-semibold tabular-nums text-slate-600 dark:bg-white/[0.1] dark:text-slate-300">{count}</span>
                      )}
                    </a>
                  </li>
                )
              })}
            </ul>
          </div>
        )
      })}
    </div>
  )
}

/** Quiet global status: the sidebar always shows it, the top bar only surfaces a problem. */
function DiscoveryStatus({ variant }: { variant: 'sidebar' | 'alert' }) {
  const { health, navigate } = useAdmin()
  if (!health) return null
  const online = health.discovery.available
  if (variant === 'alert' && online) return null
  return (
    <button
      type="button"
      onClick={() => navigate('settings')}
      className={cx(
        'inline-flex cursor-pointer items-center gap-2 rounded-md text-xs font-medium',
        variant === 'sidebar'
          ? 'h-8 w-full px-2.5 text-slate-500 hover:bg-slate-900/[0.04] hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.05] dark:hover:text-white'
          : 'h-8 border border-red-200 bg-red-50 px-2.5 text-red-700 dark:border-red-400/20 dark:bg-red-400/10 dark:text-red-300',
        focusRing
      )}
    >
      <span className={cx('h-1.5 w-1.5 rounded-full', online ? 'bg-emerald-500' : 'bg-red-500')} aria-hidden="true" />
      {online ? 'Discovery ready' : 'Discovery unavailable'}
    </button>
  )
}

function Brand() {
  return (
    <div className="flex items-center gap-2.5 px-2.5">
      <Image src="/nivello-logo-text-light.svg" alt="Nivello" width={160} height={46} className="h-auto w-[96px] dark:hidden" />
      <Image src="/nivello-logo-text.svg" alt="Nivello" width={160} height={46} className="hidden h-auto w-[96px] dark:block" />
      <span className="rounded bg-slate-900/[0.07] px-1.5 py-px text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-600 dark:bg-white/10 dark:text-slate-300">Admin</span>
    </div>
  )
}

function Breadcrumb() {
  const { route } = useAdmin()
  const area = areaFor(route.section)
  const group = AREA_GROUPS.find(g => g.areas.some(a => a.id === area.id))
  const trail = [group && group.label !== area.label ? group.label : null, area.id === 'leadforge' ? 'Lead Forge' : null, SECTION_TITLES[route.section]].filter(
    (part, index, all): part is string => !!part && all.indexOf(part) === index
  )
  return (
    <nav aria-label="Breadcrumb" className="min-w-0">
      <ol className="flex items-center gap-1.5 text-[13px]">
        {trail.map((part, index) => (
          <li key={part} className="flex min-w-0 items-center gap-1.5" aria-current={index === trail.length - 1 ? 'page' : undefined}>
            {index > 0 && (
              <span aria-hidden="true" className="hidden text-slate-300 sm:inline dark:text-slate-600">
                /
              </span>
            )}
            <span className={cx('truncate', index === trail.length - 1 ? 'font-medium text-slate-900 dark:text-white' : 'hidden text-slate-500 sm:inline dark:text-slate-400')}>{part}</span>
          </li>
        ))}
      </ol>
    </nav>
  )
}

function LeadForgeNav() {
  const { route, navigate, health, openBatches } = useAdmin()
  const counts: Partial<Record<AdminSection, number>> = { find: openBatches.length, duplicates: health?.counts.pendingDuplicates ?? 0 }
  return (
    <LocalNav
      label="Lead Forge"
      items={LEADFORGE_TABS.map(tab => ({
        id: tab.section,
        label: tab.label,
        href: `#/${tab.section}`,
        active: route.section === tab.section,
        count: counts[tab.section] || null,
        onSelect: () => navigate(tab.section)
      }))}
    />
  )
}

export default function AdminShell() {
  const { route, logout, me, navigate } = useAdmin()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const area = areaFor(route.section)
  const View = VIEWS[route.section]

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setSearchOpen(open => !open)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    if (!mobileOpen) return
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setMobileOpen(false)
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [mobileOpen])

  const account = (
    <Menu
      label="Account"
      items={[
        { label: 'Account & security', icon: <UserRound className="h-4 w-4" />, onSelect: () => navigate('settings', { tab: 'account' }) },
        { label: 'Log out', icon: <LogOut className="h-4 w-4" />, onSelect: logout }
      ]}
      trigger={({ ref, open, toggle, onKeyDown, menuId }) => (
        <button
          ref={ref}
          type="button"
          aria-haspopup="menu"
          aria-expanded={open}
          aria-controls={open ? menuId : undefined}
          onClick={toggle}
          onKeyDown={onKeyDown}
          className={cx('flex h-9 cursor-pointer items-center gap-2 rounded-lg px-1.5 text-sm text-slate-600 hover:bg-slate-900/[0.05] dark:text-slate-300 dark:hover:bg-white/[0.07]', focusRing)}
        >
          <UserAvatar user={me} />
          <span className="hidden text-left leading-tight md:block">
            <span className="block text-sm font-medium text-slate-800 dark:text-slate-100">{me.displayName}</span>
          </span>
          <span className="sr-only">Signed in as {me.displayName}</span>
          <ChevronDown aria-hidden="true" className="h-3.5 w-3.5 text-slate-400" />
        </button>
      )}
    />
  )

  return (
    <div className={cx('flex min-h-screen', canvas)}>
      <a href="#admin-main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-lg focus:bg-slate-900 focus:px-4 focus:py-2 focus:text-sm focus:text-white">
        Skip to content
      </a>

      <aside className="sticky top-0 hidden h-screen w-[15rem] shrink-0 flex-col border-r border-slate-200/70 px-3 pb-3 pt-5 lg:flex dark:border-white/[0.06]">
        <Brand />
        <nav aria-label="Admin" className="mt-8 flex-1 overflow-y-auto">
          <NavList />
        </nav>
        <div className="border-t border-slate-200/70 pt-3 dark:border-white/[0.06]">
          <DiscoveryStatus variant="sidebar" />
        </div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-[65] lg:hidden">
          <div className="admin-fade-in absolute inset-0 bg-slate-950/50" onClick={() => setMobileOpen(false)} aria-hidden="true" />
          <div role="dialog" aria-modal="true" aria-label="Navigation" className={cx('admin-slide-in-left absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col overflow-y-auto px-3 pb-3 pt-4 shadow-2xl', canvas)}>
            <div className="flex items-center justify-between pr-1">
              <Brand />
              <IconButton label="Close navigation" onClick={() => setMobileOpen(false)}>
                <X className="h-4 w-4" />
              </IconButton>
            </div>
            <nav aria-label="Admin" className="mt-6 flex-1">
              <NavList onNavigate={() => setMobileOpen(false)} />
            </nav>
            <div className="border-t border-slate-200/70 pt-3 dark:border-white/[0.06]">
              <DiscoveryStatus variant="sidebar" />
            </div>
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 flex h-[52px] items-center gap-2 border-b border-slate-200/70 bg-admin-canvas/85 px-3 backdrop-blur-md sm:px-6 lg:px-10 dark:border-white/[0.06] dark:bg-admin-ink/85">
          <IconButton label="Open navigation" className="lg:hidden" onClick={() => setMobileOpen(true)}>
            <MenuIcon className="h-5 w-5" />
          </IconButton>
          <div className="min-w-0 flex-1">
            <Breadcrumb />
          </div>
          <DiscoveryStatus variant="alert" />
          <SearchTrigger onOpen={() => setSearchOpen(true)} />
          <NotificationBell />
          <AdminThemeToggle />
          {account}
        </header>
        <main id="admin-main" tabIndex={-1} className="min-w-0 flex-1 px-4 pb-16 pt-6 outline-none sm:px-6 lg:px-10 lg:pt-8">
          <div className="mx-auto w-full max-w-[1320px]">
            {area.id === 'leadforge' && <LeadForgeNav />}
            {route.section === 'leads' ? <LeadsPage key={route.params.toString()} /> : View ? <View /> : <Dashboard />}
          </div>
        </main>
      </div>
      <LeadDrawer />
      <CommandPalette open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  )
}
