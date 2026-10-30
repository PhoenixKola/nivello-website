'use client'

import { useCallback, useEffect, useId, useMemo, useRef, useState, type ComponentType } from 'react'
import { createPortal } from 'react-dom'
import { CornerDownLeft, FileText, Flag, FolderKanban, Inbox, ListChecks, Loader2, Plus, Radar, Receipt, Search, Users } from 'lucide-react'
import { api } from '@/lib/admin/api'
import { useDebounced, type AdminSection } from '@/lib/admin/hooks'
import type { SearchResponse, SearchResult, SearchResultType } from '@/lib/admin/types'
import { useAdmin } from './AdminContext'
import { cx, focusRing, popoverSurface } from './ui/styles'

type Icon = ComponentType<{ className?: string }>

const TYPE_META: Record<SearchResultType, { label: string; icon: Icon }> = {
  client: { label: 'Clients', icon: Users },
  lead: { label: 'Leads', icon: Radar },
  project: { label: 'Projects', icon: FolderKanban },
  proposal: { label: 'Proposals', icon: FileText },
  invoice: { label: 'Fatture', icon: Receipt },
  task: { label: 'Tasks', icon: ListChecks },
  milestone: { label: 'Milestones', icon: Flag },
  inbox: { label: 'Inbox', icon: Inbox }
}

type Row = { key: string; kind: 'action' | 'result'; label: string; hint?: string; badge?: string; icon: Icon; group: string; run: () => void }

function useSearch(query: string, enabled: boolean) {
  const [state, setState] = useState<{ query: string; data: SearchResponse | null; error: string | null }>({ query: '', data: null, error: null })
  useEffect(() => {
    if (!enabled || query.length < 2) return
    const controller = new AbortController()
    api
      .search(query, controller.signal)
      .then(data => setState({ query, data, error: null }))
      .catch(error => {
        if (error?.name !== 'AbortError') setState({ query, data: null, error: error?.message ?? 'Search failed' })
      })
    return () => controller.abort()
  }, [query, enabled])
  const settled = state.query === query
  return { data: settled ? state.data : null, error: settled ? state.error : null, loading: enabled && query.length >= 2 && !settled }
}

/** Visible search trigger for the top bar. */
export function SearchTrigger({ onOpen }: { onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label="Search (Ctrl+K)"
      aria-keyshortcuts="Control+K Meta+K"
      className={cx(
        'inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-slate-200/80 bg-white/70 px-2.5 text-[13px] text-slate-500 transition-colors hover:border-slate-300 hover:text-slate-800 dark:border-white/[0.08] dark:bg-white/[0.03] dark:text-slate-400 dark:hover:border-white/20 dark:hover:text-white sm:w-56',
        focusRing
      )}
    >
      <Search aria-hidden="true" className="h-4 w-4 shrink-0" />
      <span className="hidden flex-1 text-left sm:inline">Search…</span>
      <kbd className="hidden rounded border border-slate-200 px-1.5 text-[10.5px] font-medium text-slate-400 sm:inline dark:border-white/10">Ctrl K</kbd>
    </button>
  )
}

export default function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { navigate, openLead } = useAdmin()
  const [value, setValue] = useState('')
  const [active, setActive] = useState(0)
  const [pickProject, setPickProject] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const id = useId()
  const listId = `${id}-list`
  const query = useDebounced(value.trim(), 220)
  const { data, error, loading } = useSearch(query, open)

  const close = useCallback(() => {
    setValue('')
    setActive(0)
    setPickProject(false)
    onClose()
  }, [onClose])

  useEffect(() => {
    if (!open) return
    const previous = document.activeElement as HTMLElement | null
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    inputRef.current?.focus()
    return () => {
      document.body.style.overflow = overflow
      previous?.focus?.()
    }
  }, [open])

  const go = useCallback(
    (result: SearchResult) => {
      close()
      switch (result.type) {
        case 'lead':
          return openLead(result.id)
        case 'client':
          return navigate('clients', { client: result.id })
        case 'project':
          return navigate('projects', { project: result.id })
        case 'task':
          return navigate('projects', { project: result.parentId ?? '', tab: 'tasks' })
        case 'milestone':
          return navigate('projects', { project: result.parentId ?? '', tab: 'milestones' })
        case 'proposal':
          return navigate('proposals', { proposal: result.id })
        case 'invoice':
          return navigate('proposals', { doc: 'invoices', invoice: result.id })
        case 'inbox':
          return navigate('inbox', { inquiry: result.id })
      }
    },
    [close, navigate, openLead]
  )

  const rows = useMemo<Row[]>(() => {
    const action = (label: string, icon: Icon, run: () => void, keepOpen = false): Row => ({ key: `a:${label}`, kind: 'action', label, icon, group: 'Quick actions', run: keepOpen ? run : () => (close(), run()) })
    const go2 = (section: AdminSection, params: Record<string, string>) => () => navigate(section, params)
    const actions: Row[] = [
      action('New lead', Plus, go2('leads', { new: '1' })),
      action('New project', Plus, go2('projects', { new: '1' })),
      action('New Preventivo', Plus, go2('proposals', { new: '1' })),
      action('New Fattura', Plus, go2('proposals', { doc: 'invoices', new: '1' })),
      action('Add task…', ListChecks, () => {
        setPickProject(true)
        setValue('')
        setActive(0)
      }, true)
    ]
    if (pickProject) {
      const projects = data?.groups.find(g => g.type === 'project')?.items ?? []
      return projects.map(r => ({ key: `p:${r.id}`, kind: 'result' as const, label: r.title, hint: r.subtitle, icon: FolderKanban, group: 'Pick a project for the new task', run: () => (close(), navigate('projects', { project: r.id, tab: 'tasks' })) }))
    }
    const needle = value.trim().toLowerCase()
    const matching = needle ? actions.filter(a => a.label.toLowerCase().includes(needle)) : actions
    const results: Row[] = (query === value.trim() ? (data?.groups ?? []) : []).flatMap(group =>
      group.items.map(item => ({ key: `${item.type}:${item.id}`, kind: 'result' as const, label: item.title, hint: item.subtitle, badge: item.badge, icon: TYPE_META[item.type].icon, group: TYPE_META[item.type].label, run: () => go(item) }))
    )
    return [...results, ...matching]
  }, [pickProject, data, value, query, close, navigate, go])

  const activeIndex = Math.min(active, Math.max(0, rows.length - 1))
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [activeIndex, rows])

  if (!open) return null

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      if (pickProject) setPickProject(false)
      else close()
    } else if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActive(rows.length ? (activeIndex + 1) % rows.length : 0)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive(rows.length ? (activeIndex - 1 + rows.length) % rows.length : 0)
    } else if (event.key === 'Enter') {
      event.preventDefault()
      rows[activeIndex]?.run()
    } else if (event.key === 'Tab') {
      // The palette is one control: keep focus on the input.
      event.preventDefault()
    }
  }

  const short = value.trim().length < 2 && !pickProject
  const noResults = !short && !loading && !error && !rows.some(r => r.kind === 'result')

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-start justify-center p-3 pt-[10vh] sm:p-6 sm:pt-[12vh]" onKeyDown={onKeyDown}>
      <div className="admin-fade-in absolute inset-0 bg-slate-950/45 backdrop-blur-[2px] dark:bg-black/60" onClick={close} aria-hidden="true" />
      <div role="dialog" aria-modal="true" aria-label="Search" data-admin-dialog className={cx('admin-pop-in relative flex max-h-[min(34rem,78vh)] w-full max-w-xl flex-col overflow-hidden', popoverSurface)}>
        <div className="flex items-center gap-2 border-b border-slate-100 px-3.5 dark:border-white/[0.07]">
          {loading ? <Loader2 aria-hidden="true" className="h-4 w-4 shrink-0 animate-spin text-slate-400" /> : <Search aria-hidden="true" className="h-4 w-4 shrink-0 text-slate-400" />}
          <input
            ref={inputRef}
            value={value}
            onChange={event => {
              setValue(event.target.value)
              setActive(0)
            }}
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={rows[activeIndex] ? `${id}-opt-${activeIndex}` : undefined}
            aria-autocomplete="list"
            aria-label={pickProject ? 'Search projects' : 'Search clients, leads, projects, proposals, invoices and tasks'}
            placeholder={pickProject ? 'Find the project to add a task to…' : 'Search clients, leads, projects, Preventivi, Fatture, tasks…'}
            maxLength={60}
            autoComplete="off"
            spellCheck={false}
            className="h-12 min-w-0 flex-1 bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400 dark:text-white"
          />
          <kbd className="hidden rounded border border-slate-200 px-1.5 text-[10.5px] text-slate-400 sm:inline dark:border-white/10">Esc</kbd>
        </div>
        <div ref={listRef} id={listId} role="listbox" aria-label="Results" className="min-h-0 flex-1 overflow-y-auto p-1.5">
          {rows.map((row, index) => {
            const heading = index === 0 || rows[index - 1].group !== row.group
            return (
              <div key={row.key} role="presentation">
                {heading && <p className="px-2.5 pb-1 pt-2.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-400 dark:text-slate-500">{row.group}</p>}
                <div
                  id={`${id}-opt-${index}`}
                  role="option"
                  aria-selected={index === activeIndex}
                  onMouseMove={() => setActive(index)}
                  onClick={row.run}
                  className={cx('flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2', index === activeIndex ? 'bg-slate-100 dark:bg-white/[0.07]' : '')}
                >
                  <row.icon aria-hidden="true" className="h-4 w-4 shrink-0 text-slate-400" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-slate-900 dark:text-white">{row.label}</span>
                    {row.hint && <span className="block truncate text-xs text-slate-500 dark:text-slate-400">{row.hint}</span>}
                  </span>
                  {row.badge && <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10.5px] font-medium capitalize text-slate-500 dark:bg-white/[0.07] dark:text-slate-400">{row.badge.replace(/_/g, ' ')}</span>}
                  {index === activeIndex && <CornerDownLeft aria-hidden="true" className="hidden h-3.5 w-3.5 shrink-0 text-slate-400 sm:block" />}
                </div>
              </div>
            )
          })}
          {short && rows.length > 0 && <p className="px-2.5 pb-2 pt-3 text-xs text-slate-400">Type at least 2 characters to search records.</p>}
          {noResults && <p className="px-2.5 py-6 text-center text-sm text-slate-500 dark:text-slate-400">No matches for “{value.trim()}”.</p>}
          {error && <p role="alert" className="px-2.5 py-6 text-center text-sm text-red-600 dark:text-red-300">{error}</p>}
          {data?.truncated && !short && <p className="px-2.5 pb-2 text-center text-xs text-slate-400">Showing partial results — refine your search.</p>}
        </div>
        <p aria-live="polite" className="sr-only">
          {short ? '' : loading ? 'Searching' : `${rows.filter(r => r.kind === 'result').length} results`}
        </p>
      </div>
    </div>,
    document.body
  )
}
