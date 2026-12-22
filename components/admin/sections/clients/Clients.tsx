'use client'

import { useEffect, useState } from 'react'
import { AlertCircle, Building2, FilePlus2, FolderPlus, MoreHorizontal, Pencil, Plus, Trash2, UserPlus } from 'lucide-react'
import { api, ApiError } from '@/lib/admin/api'
import { PROPOSAL_STATUS_META, STAGE_LABEL } from '@/lib/admin/constants'
import { formatDate, formatDay, formatMoney, formatRelative } from '@/lib/admin/format'
import { useDebounced, useNow } from '@/lib/admin/hooks'
import type { ClientDetail, ClientInput, ClientRow } from '@/lib/admin/types'
import { useAdmin } from '../../AdminContext'
import { Badge, StatusBadge } from '../../ui/Badge'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { EmptyState, Pagination, Skeleton } from '../../ui/Controls'
import { SearchInput, TextArea, TextField } from '../../ui/Inputs'
import { Block } from '../../ui/Layout'
import { Menu } from '../../ui/Listbox'
import { ConfirmDialog, Modal } from '../../ui/Overlay'
import PageHeader from '../../ui/PageHeader'
import { useToast } from '../../ui/Toast'
import { cx, divide, focusRing } from '../../ui/styles'
import { INVOICE_STATUS_META } from '../invoices/meta'

const FIELD_LABELS: { key: keyof ClientInput; label: string; wide?: boolean; type?: string }[] = [
  { key: 'name', label: 'Display name', wide: true },
  { key: 'legalName', label: 'Legal name', wide: true },
  { key: 'contactName', label: 'Contact person' },
  { key: 'clientCode', label: 'Client code (max 6)' },
  { key: 'email', label: 'Email', type: 'email' },
  { key: 'phone', label: 'Phone', type: 'tel' },
  { key: 'sector', label: 'Company / sector', wide: true },
  { key: 'address', label: 'Address', wide: true },
  { key: 'city', label: 'City' },
  { key: 'country', label: 'Country' },
  { key: 'website', label: 'Website', wide: true }
]

const EMPTY: ClientInput = { name: '', legalName: '', contactName: '', email: '', phone: '', sector: '', address: '', city: '', country: '', website: '', clientCode: '', notes: '' }

/** Create or edit a client. A similar-client warning from the server is shown with a way to open it or create anyway. */
export function ClientFormModal({ open, onClose, initial, clientId, onSaved }: { open: boolean; onClose: () => void; initial?: ClientInput; clientId?: string; onSaved: (detail: ClientDetail) => void }) {
  const toast = useToast()
  const { navigate } = useAdmin()
  const [form, setForm] = useState<ClientInput>({ ...EMPTY, ...initial })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [similar, setSimilar] = useState<ClientRow[]>([])

  const save = async (force = false) => {
    setBusy(true)
    setError(null)
    try {
      const detail = clientId ? await api.updateClient(clientId, form) : await api.createClient(form, force)
      toast.success(clientId ? 'Client updated' : 'Client created')
      onSaved(detail)
    } catch (err) {
      if (err instanceof ApiError && err.code === 'SIMILAR_CLIENT') setSimilar(((err.details?.similar ?? []) as ClientRow[]) ?? [])
      else setError(err instanceof Error ? err.message : 'Could not save the client.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={clientId ? 'Edit client' : 'New client'}
      description={clientId ? 'Changes apply to the profile only. Sent Preventivi and issued Fatture keep the details they were issued with.' : 'One canonical record for a client. Link leads, projects and documents to it afterwards.'}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button variant="primary" onClick={() => save(false)} loading={busy} disabled={!form.name?.trim()}>
            {clientId ? 'Save client' : 'Create client'}
          </Button>
        </>
      }
    >
      <form
        onSubmit={event => {
          event.preventDefault()
          if (form.name?.trim()) void save(false)
        }}
        className="grid grid-cols-1 gap-4 sm:grid-cols-2"
      >
        {FIELD_LABELS.map(field => (
          <TextField
            key={field.key}
            label={field.label}
            type={field.type}
            value={(form[field.key] as string) ?? ''}
            onChange={event => setForm(f => ({ ...f, [field.key]: event.target.value }))}
            wrapperClassName={field.wide ? 'sm:col-span-2' : undefined}
            data-autofocus={field.key === 'name' ? true : undefined}
          />
        ))}
        <TextArea label="Internal notes" value={form.notes ?? ''} onChange={event => setForm(f => ({ ...f, notes: event.target.value }))} className="sm:col-span-2" />
        <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
      </form>
      {similar.length > 0 && (
        <div role="alert" className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-400/10 dark:text-amber-200">
          <p className="font-medium">A similar client already exists</p>
          <ul className="mt-1.5 space-y-1">
            {similar.map(c => (
              <li key={c.id} className="flex items-center justify-between gap-2">
                <span className="min-w-0 truncate">
                  {c.name} <span className="text-xs opacity-75">· {c.reason}</span>
                </span>
                <Button size="sm" variant="secondary" onClick={() => (onClose(), navigate('clients', { client: c.id }))}>
                  Open
                </Button>
              </li>
            ))}
          </ul>
          <Button size="sm" variant="secondary" className="mt-2" onClick={() => save(true)} loading={busy}>
            Create a new client anyway
          </Button>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-4 text-sm text-red-600 dark:text-red-300">
          {error}
        </p>
      )}
    </Modal>
  )
}

function ClientsIndex() {
  const { navigate, route } = useAdmin()
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const query = useDebounced(q.trim(), 250)
  const [data, setData] = useState<{ items: ClientRow[]; total: number; pages: number } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [creating, setCreating] = useState(() => route.params.get('new') === '1')

  useEffect(() => {
    const controller = new AbortController()
    api
      .clients(query, page, 25, controller.signal)
      .then(result => {
        setData(result)
        setError(null)
      })
      .catch(err => err?.name !== 'AbortError' && setError(err.message))
    return () => controller.abort()
  }, [query, page])

  const linkText = (row: ClientRow) =>
    [
      [row.links?.project, 'project'],
      [row.links?.proposal, 'Preventivo'],
      [row.links?.invoice, 'Fattura'],
      [row.links?.lead, 'lead']
    ]
      .filter(([n]) => n)
      .map(([n, label]) => `${n} ${label}${n === 1 ? '' : label === 'Preventivo' ? 'i' : label === 'Fattura' ? 'e' : 's'}`)
      .join(' · ')

  return (
    <>
      <PageHeader
        title="Clients"
        description="One profile per client, linking their leads, projects, Preventivi and Fatture."
        actions={
          <Button variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => setCreating(true)}>
            New client
          </Button>
        }
      />
      <div className="mb-4 max-w-md">
        <SearchInput
          value={q}
          onChange={value => {
            setQ(value)
            setPage(1)
          }}
          placeholder="Search name, contact, email, phone…"
          label="Search clients"
        />
      </div>
      <Card>
        {error && !data ? (
          <EmptyState icon={<AlertCircle className="h-5 w-5" />} title="Clients unavailable" description={error} />
        ) : !data ? (
          <div className="space-y-2 p-4">
            {[0, 1, 2, 3].map(i => (
              <Skeleton key={i} className="h-12" />
            ))}
          </div>
        ) : data.items.length === 0 ? (
          <EmptyState
            icon={<Building2 className="h-5 w-5" />}
            title={query ? 'No clients match' : 'No clients yet'}
            description={query ? 'Try another name, email or phone.' : 'Create a client, or open a lead, Preventivo or Fattura and use “Create client from this” to start from existing details.'}
            action={
              !query && (
                <Button variant="primary" onClick={() => setCreating(true)}>
                  New client
                </Button>
              )
            }
          />
        ) : (
          <>
            <ul className={divide}>
              {data.items.map(row => (
                <li key={row.id}>
                  <a
                    href={`#/clients?client=${row.id}`}
                    onClick={event => {
                      event.preventDefault()
                      navigate('clients', { client: row.id })
                    }}
                    className={cx('flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 transition-colors hover:bg-slate-50 dark:hover:bg-white/[0.03]', focusRing)}
                  >
                    <span className="min-w-0 flex-1 basis-56">
                      <span className="block truncate text-sm font-medium text-slate-900 dark:text-white">{row.name}</span>
                      <span className="block truncate text-xs text-slate-500 dark:text-slate-400">{[row.contactName, row.email, row.phone].filter(Boolean).join(' · ') || 'No contact details'}</span>
                    </span>
                    <span className="hidden min-w-0 basis-40 truncate text-xs text-slate-500 md:block dark:text-slate-400">{row.sector}</span>
                    <span className="min-w-0 basis-56 truncate text-xs text-slate-500 dark:text-slate-400">{linkText(row) || 'Nothing linked yet'}</span>
                  </a>
                </li>
              ))}
            </ul>
            {data.pages > 1 && (
              <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 dark:border-white/[0.06]">
                <span className="text-xs text-slate-500">{data.total} clients</span>
                <Pagination page={page} pages={data.pages} onPage={setPage} />
              </div>
            )}
          </>
        )}
      </Card>
      {creating && (
        <ClientFormModal
          open
          onClose={() => {
            setCreating(false)
            if (route.params.get('new')) navigate('clients')
          }}
          onSaved={detail => {
            setCreating(false)
            navigate('clients', { client: detail.client.id })
          }}
        />
      )}
    </>
  )
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  if (!children) return null
  return (
    <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-2 py-1.5 text-sm">
      <dt className="text-xs text-slate-500 dark:text-slate-400">{label}</dt>
      <dd className="min-w-0 break-words text-slate-800 dark:text-slate-100">{children}</dd>
    </div>
  )
}

function RowLink({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className={cx('flex w-full cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 text-left transition-colors hover:bg-slate-50 dark:hover:bg-white/[0.03]', focusRing)}>
      {children}
    </button>
  )
}

function ClientWorkspace({ clientId }: { clientId: string }) {
  const { navigate, openLead, notifyChanged } = useAdmin()
  const toast = useToast()
  const now = useNow(60000)
  const [detail, setDetail] = useState<ClientDetail | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [picked, setPicked] = useState<Record<string, boolean>>({})
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let cancelled = false
    api
      .client(clientId)
      .then(result => {
        if (cancelled) return
        setDetail(result)
        setError(null)
      })
      .catch(err => !cancelled && setError(err instanceof Error ? err.message : 'Could not load the client.'))
    return () => {
      cancelled = true
    }
  }, [clientId])

  if (error && !detail) {
    return (
      <>
        <PageHeader title="Client" back={{ label: 'Clients', onClick: () => navigate('clients') }} />
        <Card>
          <EmptyState icon={<AlertCircle className="h-5 w-5" />} title="Client not found" description={error} />
        </Card>
      </>
    )
  }
  if (!detail) {
    return (
      <>
        <PageHeader title="Client" back={{ label: 'Clients', onClick: () => navigate('clients') }} />
        <Skeleton className="h-64" />
      </>
    )
  }

  const { client, related, finance, timeline, suggestions } = detail
  const currencies = Object.keys(finance)
  const rel = (iso: string) => formatRelative(iso, now || Date.parse(iso))
  const pickedItems = suggestions.filter(s => picked[`${s.entity}:${s.id}`])

  const run = async (action: () => Promise<void>) => {
    setBusy(true)
    try {
      await action()
    } catch (err) {
      toast.error('Something went wrong', err instanceof Error ? err.message : undefined)
    } finally {
      setBusy(false)
    }
  }
  const linkPicked = () =>
    run(async () => {
      const result = await api.linkRecords(clientId, pickedItems.map(s => ({ entity: s.entity, id: s.id })))
      setDetail(result)
      setPicked({})
      notifyChanged()
      toast.success(`Linked ${result.linked} record${result.linked === 1 ? '' : 's'}`)
    })

  const openRecord = (entity: string, id: string) => {
    if (entity === 'lead') openLead(id)
    else if (entity === 'project') navigate('projects', { project: id })
    else if (entity === 'proposal') navigate('proposals', { proposal: id })
    else if (entity === 'inbox') navigate('inbox', { inquiry: id })
    else if (entity === 'invoice') navigate('proposals', { doc: 'invoices', invoice: id })
  }

  return (
    <>
      <PageHeader
        title={client.name}
        back={{ label: 'Clients', onClick: () => navigate('clients') }}
        description={[client.contactName, client.sector].filter(Boolean).join(' · ') || undefined}
        meta={client.clientCode ? <Badge tone="slate">Code {client.clientCode}</Badge> : undefined}
        actions={
          <>
            <Button variant="secondary" icon={<FolderPlus className="h-4 w-4" />} disabled={busy} onClick={() => run(async () => navigate('projects', { project: (await api.createClientProject(clientId)).projectId }))}>
              New project
            </Button>
            <Button variant="secondary" icon={<FilePlus2 className="h-4 w-4" />} disabled={busy} onClick={() => run(async () => navigate('proposals', { proposal: (await api.createClientProposal(clientId)).proposalId }))}>
              New Preventivo
            </Button>
            <Menu
              label="Client actions"
              items={[
                { label: 'Edit details', icon: <Pencil className="h-4 w-4" />, onSelect: () => setEditing(true) },
                { label: 'Delete client', icon: <Trash2 className="h-4 w-4" />, danger: true, onSelect: () => setDeleting(true) }
              ]}
              trigger={({ ref, open, toggle, onKeyDown, menuId }) => (
                <Button ref={ref} variant="secondary" aria-haspopup="menu" aria-expanded={open} aria-controls={open ? menuId : undefined} aria-label="More client actions" onClick={toggle} onKeyDown={onKeyDown} className="px-2.5">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              )}
            />
          </>
        }
      />

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0 space-y-6">
          <Block title="Projects" description={related.projects.length ? undefined : 'No project is linked to this client yet.'}>
            {related.projects.length > 0 && (
              <ul className={divide}>
                {related.projects.map(p => (
                  <li key={p.id}>
                    <RowLink onClick={() => navigate('projects', { project: p.id })}>
                      <span className="min-w-0 flex-1 basis-48 truncate text-sm font-medium text-slate-900 dark:text-white">{p.name}</span>
                      <Badge tone="indigo">{STAGE_LABEL[p.stage as keyof typeof STAGE_LABEL] ?? p.stage}</Badge>
                      <span className="w-24 text-right text-xs tabular-nums text-slate-500 dark:text-slate-400">{p.taskPercent === null ? 'No tasks' : `${p.taskPercent}% · ${p.completedTasks}/${p.taskCount}`}</span>
                      <span className="w-24 text-right text-xs tabular-nums text-slate-500 dark:text-slate-400">{p.value !== null ? formatMoney(p.value, p.currency) : '—'}</span>
                    </RowLink>
                  </li>
                ))}
              </ul>
            )}
          </Block>

          <Block title="Preventivi">
            {related.proposals.length === 0 ? (
              <p className="px-4 py-4 text-sm text-slate-500 dark:text-slate-400">No Preventivo is linked to this client yet.</p>
            ) : (
              <ul className={divide}>
                {related.proposals.map(p => (
                  <li key={p.id}>
                    <RowLink onClick={() => openRecord('proposal', p.id)}>
                      <span className="min-w-0 flex-1 basis-48 truncate text-sm font-medium text-slate-900 dark:text-white">
                        {p.number} <span className="font-normal text-slate-500 dark:text-slate-400">{p.title}</span>
                      </span>
                      <Badge tone={PROPOSAL_STATUS_META[p.status].tone}>{PROPOSAL_STATUS_META[p.status].label}</Badge>
                      <span className="w-24 text-right text-xs tabular-nums text-slate-500 dark:text-slate-400">{formatMoney(p.total, p.currency)}</span>
                    </RowLink>
                  </li>
                ))}
              </ul>
            )}
          </Block>

          <Block title="Fatture">
            {related.invoices.length === 0 ? (
              <p className="px-4 py-4 text-sm text-slate-500 dark:text-slate-400">No Fattura is linked to this client yet.</p>
            ) : (
              <ul className={divide}>
                {related.invoices.map(inv => (
                  <li key={inv.id}>
                    <RowLink onClick={() => openRecord('invoice', inv.id)}>
                      <span className="min-w-0 flex-1 basis-48 truncate text-sm font-medium text-slate-900 dark:text-white">
                        {inv.number ? `Fattura ${inv.number}` : 'Draft Fattura'} <span className="font-normal text-slate-500 dark:text-slate-400">{inv.issueDate ? formatDay(inv.issueDate) : ''}</span>
                      </span>
                      <Badge tone={INVOICE_STATUS_META[inv.status].tone}>{INVOICE_STATUS_META[inv.status].label}</Badge>
                      <span className="w-24 text-right text-xs tabular-nums text-slate-500 dark:text-slate-400">{formatMoney(inv.total, inv.currency)}</span>
                    </RowLink>
                  </li>
                ))}
              </ul>
            )}
          </Block>

          <Block title="Leads & inquiries">
            {related.leads.length + related.inbox.length === 0 ? (
              <p className="px-4 py-4 text-sm text-slate-500 dark:text-slate-400">No lead or inquiry is linked to this client yet.</p>
            ) : (
              <ul className={divide}>
                {related.leads.map(l => (
                  <li key={l.id}>
                    <RowLink onClick={() => openLead(l.id)}>
                      <span className="min-w-0 flex-1 basis-48 truncate text-sm font-medium text-slate-900 dark:text-white">{l.companyName}</span>
                      <StatusBadge status={l.status} />
                      <span className="w-28 truncate text-right text-xs text-slate-500 dark:text-slate-400">{l.city}</span>
                    </RowLink>
                  </li>
                ))}
                {related.inbox.map(i => (
                  <li key={i.id}>
                    <RowLink onClick={() => openRecord('inbox', i.id)}>
                      <span className="min-w-0 flex-1 basis-48 truncate text-sm font-medium text-slate-900 dark:text-white">
                        {i.name} <span className="font-normal text-slate-500 dark:text-slate-400">{i.excerpt}</span>
                      </span>
                      <Badge tone="teal">Inquiry</Badge>
                      <span className="w-28 truncate text-right text-xs text-slate-500 dark:text-slate-400">{rel(i.createdAt)}</span>
                    </RowLink>
                  </li>
                ))}
              </ul>
            )}
          </Block>

          <Block title="Activity" description="From the client’s linked records">
            {timeline.length === 0 ? (
              <p className="px-4 py-4 text-sm text-slate-500 dark:text-slate-400">Activity appears here once records are linked.</p>
            ) : (
              <ol className={divide}>
                {timeline.map(item => (
                  <li key={item.id} className="px-4 py-2.5">
                    <p className="text-sm text-slate-800 dark:text-slate-100">
                      {item.label && <span className="font-medium">{item.label} — </span>}
                      {item.message}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {[item.actor, rel(item.at)].filter(Boolean).join(' · ')}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </Block>
        </div>

        <aside className="min-w-0 space-y-6">
          <Block
            title="Details"
            actions={
              <Button size="sm" variant="ghost" icon={<Pencil className="h-3.5 w-3.5" />} onClick={() => setEditing(true)}>
                Edit
              </Button>
            }
          >
            <dl className="px-4 py-2.5">
              <Fact label="Legal name">{client.legalName}</Fact>
              <Fact label="Contact">{client.contactName}</Fact>
              <Fact label="Email">{client.email && <a className="underline-offset-2 hover:underline" href={`mailto:${client.email}`}>{client.email}</a>}</Fact>
              <Fact label="Phone">{client.phone}</Fact>
              <Fact label="Sector">{client.sector}</Fact>
              <Fact label="Address">{[client.address, client.city, client.country].filter(Boolean).join(', ')}</Fact>
              <Fact label="Website">{client.website && <a className="underline-offset-2 hover:underline" href={client.website} target="_blank" rel="noreferrer">{client.website}</a>}</Fact>
              <Fact label="Notes">{client.notes && <span className="whitespace-pre-wrap">{client.notes}</span>}</Fact>
              <Fact label="Created">{formatDate(client.createdAt)}</Fact>
            </dl>
          </Block>

          <Block title="Finance" description="Per currency, never converted">
            {currencies.length === 0 ? (
              <p className="px-4 py-4 text-sm text-slate-500 dark:text-slate-400">Money appears once a project or Fattura is linked.</p>
            ) : (
              <div className={cx('px-4', divide)}>
                {currencies.map(currency => {
                  const f = finance[currency]
                  return (
                    <dl key={currency} className="py-3 text-sm">
                      <dt className="mb-1 text-xs font-semibold text-slate-500 dark:text-slate-400">{currency}</dt>
                      {(
                        [
                          ['Contracted', f.contracted],
                          ['Invoiced', f.invoiced],
                          ['Paid', f.paid],
                          ['Outstanding', f.outstanding]
                        ] as const
                      ).map(([label, cents]) => (
                        <div key={label} className="flex justify-between py-0.5">
                          <dd className="text-slate-500 dark:text-slate-400">{label}</dd>
                          <dd className="font-medium tabular-nums text-slate-900 dark:text-white">{formatMoney(cents, currency)}</dd>
                        </div>
                      ))}
                    </dl>
                  )
                })}
                <p className="py-2.5 text-[11px] leading-relaxed text-slate-400">Invoiced is not paid: payments come from project payment records.</p>
              </div>
            )}
          </Block>

          {suggestions.length > 0 && (
            <Block title="Possible matches" description="Unlinked records that look like this client. Nothing is linked until you confirm.">
              <ul className={divide}>
                {suggestions.map(s => {
                  const key = `${s.entity}:${s.id}`
                  return (
                    <li key={key} className="flex items-start gap-2.5 px-4 py-2.5">
                      <input type="checkbox" id={`sg-${key}`} checked={!!picked[key]} onChange={event => setPicked(p => ({ ...p, [key]: event.target.checked }))} className="mt-1 h-4 w-4 cursor-pointer accent-brand-blue" />
                      <label htmlFor={`sg-${key}`} className="min-w-0 flex-1 cursor-pointer">
                        <span className="block truncate text-sm text-slate-900 dark:text-white">{s.label}</span>
                        <span className="block text-xs text-slate-500 dark:text-slate-400">
                          {s.type} · {s.reason}
                        </span>
                      </label>
                    </li>
                  )
                })}
              </ul>
              <div className="border-t border-slate-100 p-3 dark:border-white/[0.06]">
                <Button size="sm" variant="secondary" icon={<UserPlus className="h-3.5 w-3.5" />} disabled={pickedItems.length === 0} loading={busy} onClick={linkPicked}>
                  Link {pickedItems.length || ''} selected
                </Button>
              </div>
            </Block>
          )}
        </aside>
      </div>

      {editing && (
        <ClientFormModal
          open
          clientId={clientId}
          initial={client}
          onClose={() => setEditing(false)}
          onSaved={result => {
            setDetail(result)
            setEditing(false)
            notifyChanged()
          }}
        />
      )}
      <ConfirmDialog
        open={deleting}
        onClose={() => setDeleting(false)}
        danger
        title={`Delete ${client.name}?`}
        description="Only the client profile is deleted. Its leads, projects, Preventivi and Fatture are kept and simply become unlinked."
        confirmLabel="Delete client"
        onConfirm={async () => {
          try {
            const result = await api.deleteClient(clientId)
            toast.success('Client deleted', `${result.unlinked} linked record${result.unlinked === 1 ? '' : 's'} unlinked`)
            setDeleting(false)
            notifyChanged()
            navigate('clients')
          } catch (err) {
            toast.error('Could not delete the client', err instanceof Error ? err.message : undefined)
          }
        }}
      />
    </>
  )
}

export default function Clients() {
  const { route } = useAdmin()
  const clientId = route.params.get('client')
  return clientId ? <ClientWorkspace key={clientId} clientId={clientId} /> : <ClientsIndex />
}
