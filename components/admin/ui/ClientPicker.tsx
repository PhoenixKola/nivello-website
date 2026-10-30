'use client'

import { useCallback, useEffect, useState } from 'react'
import { Building2, Link2, Unlink } from 'lucide-react'
import { api, ApiError } from '@/lib/admin/api'
import { useDebounced } from '@/lib/admin/hooks'
import type { ClientLinkEntity, ClientRow } from '@/lib/admin/types'
import { useAdmin } from '../AdminContext'
import { Button } from './Button'
import { SearchInput } from './Inputs'
import { Modal } from './Overlay'
import { useToast } from './Toast'
import { cx, divide, focusRing } from './styles'

/**
 * Shows which canonical client a saved record is linked to, and lets the user link, change, unlink or create one from it.
 * Linking only sets the record's clientId: proposal revisions and issued invoice snapshots are never rewritten.
 */
export default function ClientPicker({ entity, recordId, className, onChange }: { entity: ClientLinkEntity; recordId: string; className?: string; onChange?: (client: ClientRow | null) => void }) {
  const { navigate, notifyChanged } = useAdmin()
  const toast = useToast()
  const [client, setClient] = useState<ClientRow | null | undefined>(undefined)
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const query = useDebounced(q.trim(), 200)
  const [results, setResults] = useState<ClientRow[] | null>(null)
  const [similar, setSimilar] = useState<ClientRow[]>([])
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let cancelled = false
    api
      .clientForRecord(entity, recordId)
      .then(result => !cancelled && setClient(result.client))
      .catch(() => !cancelled && setClient(null))
    return () => {
      cancelled = true
    }
  }, [entity, recordId])

  useEffect(() => {
    if (!open) return
    const controller = new AbortController()
    api
      .clients(query, 1, 6, controller.signal)
      .then(result => setResults(result.items))
      .catch(() => undefined)
    return () => controller.abort()
  }, [open, query])

  const apply = useCallback(
    (next: ClientRow | null) => {
      setClient(next)
      onChange?.(next)
      notifyChanged()
    },
    [onChange, notifyChanged]
  )

  const link = async (target: string | null) => {
    setBusy(true)
    try {
      const result = await api.linkRecord(entity, recordId, target)
      apply(result.client)
      setOpen(false)
      toast.success(target ? 'Linked to client' : 'Client unlinked')
    } catch (err) {
      toast.error('Could not update the link', err instanceof Error ? err.message : undefined)
    } finally {
      setBusy(false)
    }
  }

  const createFrom = async (force: boolean) => {
    setBusy(true)
    try {
      const detail = await api.createClientFrom(entity, recordId, force)
      apply(detail.client)
      setOpen(false)
      toast.success('Client created and linked')
    } catch (err) {
      if (err instanceof ApiError && err.code === 'SIMILAR_CLIENT') setSimilar(((err.details?.similar ?? []) as ClientRow[]) ?? [])
      else toast.error('Could not create the client', err instanceof Error ? err.message : undefined)
    } finally {
      setBusy(false)
    }
  }

  if (client === undefined) return null

  return (
    <div className={cx('flex flex-wrap items-center gap-x-2 gap-y-1.5 text-sm', className)}>
      <Building2 aria-hidden="true" className="h-4 w-4 shrink-0 text-slate-400" />
      <span className="text-xs text-slate-500 dark:text-slate-400">Client profile</span>
      {client ? (
        <>
          <button type="button" onClick={() => navigate('clients', { client: client.id })} className={cx('cursor-pointer rounded font-medium text-slate-900 underline-offset-2 hover:underline dark:text-white', focusRing)}>
            {client.name}
          </button>
          <Button size="sm" variant="ghost" onClick={() => setOpen(true)} disabled={busy}>
            Change
          </Button>
          <Button size="sm" variant="ghost" icon={<Unlink className="h-3.5 w-3.5" />} onClick={() => link(null)} disabled={busy} aria-label="Unlink client">
            Unlink
          </Button>
        </>
      ) : (
        <>
          <span className="text-slate-500 dark:text-slate-400">Not linked</span>
          <Button size="sm" variant="secondary" icon={<Link2 className="h-3.5 w-3.5" />} onClick={() => setOpen(true)}>
            Link client
          </Button>
        </>
      )}
      <Modal
        open={open}
        onClose={() => {
          setOpen(false)
          setSimilar([])
        }}
        title="Link to a client"
        description="Pick an existing client, or create one from this record’s details. Nothing is merged automatically."
        footer={
          <Button variant="secondary" onClick={() => createFrom(false)} loading={busy}>
            Create client from this record
          </Button>
        }
      >
        <SearchInput value={q} onChange={setQ} placeholder="Search clients…" label="Search clients to link" />
        <ul className={cx('mt-3 max-h-64 overflow-y-auto rounded-lg border border-slate-100 dark:border-white/[0.07]', divide)}>
          {(results ?? []).map(row => (
            <li key={row.id}>
              <button type="button" onClick={() => link(row.id)} disabled={busy} className={cx('flex w-full cursor-pointer flex-col px-3 py-2 text-left hover:bg-slate-50 dark:hover:bg-white/[0.04]', focusRing)}>
                <span className="truncate text-sm font-medium text-slate-900 dark:text-white">{row.name}</span>
                <span className="truncate text-xs text-slate-500 dark:text-slate-400">{[row.contactName, row.email].filter(Boolean).join(' · ')}</span>
              </button>
            </li>
          ))}
          {results && results.length === 0 && <li className="px-3 py-4 text-center text-sm text-slate-500">No clients found.</li>}
        </ul>
        {similar.length > 0 && (
          <div role="alert" className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-400/10 dark:text-amber-200">
            <p className="font-medium">Similar clients already exist</p>
            <ul className="mt-1.5 space-y-1">
              {similar.map(row => (
                <li key={row.id} className="flex items-center justify-between gap-2">
                  <span className="min-w-0 truncate">
                    {row.name} <span className="text-xs opacity-75">· {row.reason}</span>
                  </span>
                  <Button size="sm" variant="secondary" onClick={() => link(row.id)} disabled={busy}>
                    Link to this
                  </Button>
                </li>
              ))}
            </ul>
            <Button size="sm" variant="secondary" className="mt-2" onClick={() => createFrom(true)} loading={busy}>
              Create a new client anyway
            </Button>
          </div>
        )}
      </Modal>
    </div>
  )
}
