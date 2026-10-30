'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { AlertCircle, AlertTriangle, Receipt } from 'lucide-react'
import { api } from '@/lib/admin/api'
import { formatDay, formatMoney } from '@/lib/admin/format'
import { useDebounced } from '@/lib/admin/hooks'
import type { InvoiceStatus, InvoiceSummary } from '@/lib/admin/types'
import { useAdmin } from '../../AdminContext'
import { Badge } from '../../ui/Badge'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { EmptyState, Skeleton, Tabs, useShowMore } from '../../ui/Controls'
import { SearchInput, TextField } from '../../ui/Inputs'
import { Modal } from '../../ui/Overlay'
import { useToast } from '../../ui/Toast'
import PageHeader from '../../ui/PageHeader'
import { cx, divide, focusRing } from '../../ui/styles'
import { PaymentStatusBadge } from '../finance/Reconciliation'
import DocumentTabs from './DocumentTabs'
import InvoiceEditor from './InvoiceEditor'
import { INVOICE_STATUS_META, SDI_STATUS_META } from './meta'

type PaymentFilter = 'all' | 'unpaid' | 'partial' | 'paid' | 'overdue'
const PAYMENT_FILTERS: { value: PaymentFilter; label: string }[] = [
  { value: 'all', label: 'Any payment' },
  { value: 'unpaid', label: 'Unpaid' },
  { value: 'partial', label: 'Partially paid' },
  { value: 'paid', label: 'Paid' },
  { value: 'overdue', label: 'Overdue' }
]

type Filter = InvoiceStatus | 'all' | 'overdue'
const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'draft', label: 'Drafts' },
  { value: 'ready', label: 'Ready' },
  { value: 'issued', label: 'Issued' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'paid', label: 'Paid' },
  { value: 'cancelled', label: 'Cancelled' }
]

/** Creates the draft for a `new=1` link (blank, from a project or from an accepted Preventivo), then opens it. */
function NewInvoice({ proposalId, projectId }: { proposalId: string | null; projectId: string | null }) {
  const { navigate } = useAdmin()
  const toast = useToast()
  const [mode, setMode] = useState<'items' | 'percent'>('items')
  const [percent, setPercent] = useState('30')
  const [busy, setBusy] = useState(false)
  const started = useRef(false)

  const create = useCallback(
    async (from?: { proposalId?: string; projectId?: string; mode?: 'items' | 'percent'; percent?: number }) => {
      setBusy(true)
      try {
        const detail = await api.createInvoice({}, from)
        toast.success('Draft Fattura created')
        navigate('proposals', { doc: 'invoices', invoice: detail.invoice.id })
      } catch (err) {
        toast.error('Could not create the Fattura', (err as Error).message)
        navigate('proposals', { doc: 'invoices' })
      } finally {
        setBusy(false)
      }
    },
    [navigate, toast]
  )

  useEffect(() => {
    if (proposalId || started.current) return
    started.current = true
    const timer = setTimeout(() => create(projectId ? { projectId } : undefined), 0)
    return () => clearTimeout(timer)
  }, [proposalId, projectId, create])

  if (!proposalId) return <Skeleton className="h-64" />
  return (
    <Modal
      open
      onClose={() => navigate('proposals', { proposal: proposalId })}
      size="sm"
      title="Create Fattura from Preventivo"
      description="The draft starts from the Preventivo. Every line, amount and client detail stays editable before you finalize it."
      footer={
        <>
          <Button variant="ghost" onClick={() => navigate('proposals', { proposal: proposalId })}>
            Cancel
          </Button>
          <Button variant="primary" loading={busy} disabled={mode === 'percent' && !(Number(percent.replace(',', '.')) > 0 && Number(percent.replace(',', '.')) <= 100)} onClick={() => create({ proposalId, mode, percent: Number(percent.replace(',', '.')) })}>
            Create draft
          </Button>
        </>
      }
    >
      <div className="space-y-3" role="radiogroup" aria-label="What to invoice">
        {(
          [
            ['items', 'All Preventivo items', 'Every non-optional line, with its price. Remove or adjust lines in the draft.'],
            ['percent', 'A percentage of the total', 'One line for a deposit or instalment, e.g. 30% on acceptance.']
          ] as const
        ).map(([value, label, hint]) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={mode === value}
            onClick={() => setMode(value)}
            className={cx('w-full cursor-pointer rounded-xl border px-4 py-3 text-left transition-colors', mode === value ? 'border-[var(--brand-blue)] bg-sky-50/60 dark:border-[var(--brand-gold)] dark:bg-white/[0.05]' : 'border-slate-200 hover:border-slate-300 dark:border-white/10', focusRing)}
          >
            <span className="block text-sm font-semibold text-slate-900 dark:text-white">{label}</span>
            <span className="block text-xs text-slate-500 dark:text-slate-400">{hint}</span>
          </button>
        ))}
        {mode === 'percent' && <TextField label="Percentage of the Preventivo total" inputMode="decimal" value={percent} onChange={e => setPercent(e.target.value)} />}
      </div>
    </Modal>
  )
}

/** Fatture list and routing (Proposals area, `doc=invoices`). */
export default function Invoices() {
  const { route, navigate } = useAdmin()
  const [filter, setFilter] = useState<Filter>('all')
  const [payment, setPayment] = useState<PaymentFilter>(() => {
    const fromLink = route.params.get('payment')
    return PAYMENT_FILTERS.some(f => f.value === fromLink) ? (fromLink as PaymentFilter) : 'all'
  })
  const [q, setQ] = useState('')
  const debouncedQ = useDebounced(q)
  const [data, setData] = useState<{ invoices: InvoiceSummary[]; counts: Record<Filter, number>; paymentCounts: Record<Exclude<PaymentFilter, 'all'>, number>; billingReady: boolean } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [version, setVersion] = useState(0)
  const selected = route.params.get('invoice')
  const creating = route.params.get('new') === '1'
  const { visible, button: showMore } = useShowMore(data?.invoices ?? [])

  useEffect(() => {
    if (selected || creating) return
    let cancelled = false
    api
      .invoices(filter, debouncedQ, payment)
      .then(result => {
        if (cancelled) return
        setData({ ...result, counts: { ...result.counts, all: Object.entries(result.counts).filter(([k]) => k !== 'overdue').reduce((sum, [, n]) => sum + n, 0) } })
        setError(null)
      })
      .catch(err => !cancelled && setError(err.message))
    return () => {
      cancelled = true
    }
  }, [filter, debouncedQ, payment, version, selected, creating])

  if (selected && /^inv_[a-f0-9]{16}$/.test(selected)) {
    return <InvoiceEditor key={selected} id={selected} onChanged={() => setVersion(v => v + 1)} />
  }
  if (creating) {
    return <NewInvoice proposalId={route.params.get('proposal')} projectId={route.params.get('project')} />
  }

  return (
    <div>
      <PageHeader
        title="Proposals"
        description="Preventivi sent to clients, and the Fatture that follow once they are accepted."
        actions={
          <Button variant="primary" size="sm" icon={<Receipt className="h-3.5 w-3.5" />} onClick={() => navigate('proposals', { doc: 'invoices', new: '1' })}>
            New Fattura
          </Button>
        }
      />
      <div className="mb-4">
        <DocumentTabs value="invoices" />
      </div>
      {data && !data.billingReady && (
        <div role="status" className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-100">
          <AlertTriangle aria-hidden="true" className="h-4 w-4 shrink-0" />
          <span className="flex-1">Complete Nivello’s billing profile before finalizing Fatture.</span>
          <Button size="sm" variant="secondary" onClick={() => navigate('settings', { tab: 'billing' })}>
            Settings → Billing
          </Button>
        </div>
      )}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <Tabs label="Fattura filter" value={filter} onChange={setFilter} tabs={FILTERS.map(f => ({ ...f, count: data?.counts[f.value] }))} />
        <SearchInput value={q} onChange={setQ} placeholder="Search number or client…" label="Search Fatture" className="w-full min-w-0 sm:w-72" />
      </div>
      <div className="mb-3">
        <Tabs label="Payment filter" value={payment} onChange={setPayment} tabs={PAYMENT_FILTERS.map(f => ({ ...f, count: f.value === 'all' ? undefined : data?.paymentCounts?.[f.value] }))} />
      </div>
      <Card>
        {error && !data ? (
          <EmptyState icon={<AlertCircle className="h-5 w-5" />} title="Fatture unavailable" description={error} action={<Button onClick={() => setVersion(v => v + 1)}>Try again</Button>} />
        ) : !data ? (
          <Skeleton className="m-5 h-32" />
        ) : !data.invoices.length ? (
          <EmptyState icon={<Receipt className="h-5 w-5" />} title={q || filter !== 'all' || payment !== 'all' ? 'No Fatture match' : 'No Fatture yet'} description={filter === 'all' && payment === 'all' && !q ? 'Create one from an accepted Preventivo, a project, or from scratch.' : undefined} />
        ) : (
          <>
            <div aria-hidden="true" className="hidden grid-cols-[7.5rem_minmax(0,1fr)_13rem_7.5rem] gap-x-4 border-b border-slate-100 px-5 py-2 text-[11px] font-medium uppercase tracking-[0.08em] text-slate-400 md:grid dark:border-white/[0.06] dark:text-slate-500">
              <span>Number</span>
              <span>Client</span>
              <span>Status</span>
              <span className="text-right">Total</span>
            </div>
            <ul className={divide}>
              {visible.map(inv => (
                <li key={inv.id}>
                  <button
                    type="button"
                    onClick={() => navigate('proposals', { doc: 'invoices', invoice: inv.id })}
                    className={cx('grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-5 py-3 text-left transition-colors hover:bg-slate-50 md:grid-cols-[7.5rem_minmax(0,1fr)_13rem_7.5rem] dark:hover:bg-white/[0.03]', focusRing)}
                  >
                    <span className="font-mono text-xs text-slate-500 dark:text-slate-400">{inv.number ?? 'Draft'}</span>
                    <span className="order-last col-span-2 min-w-0 md:order-none md:col-span-1">
                      <span className="block truncate text-sm font-medium text-slate-900 dark:text-white">{inv.clientName || 'Client not set'}</span>
                      <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
                        {formatDay(inv.issueDate)}
                        {inv.dueDate ? ` · due ${formatDay(inv.dueDate)}` : ''} · SdI: {SDI_STATUS_META[inv.sdiStatus].label}
                      </span>
                    </span>
                    <span className="col-start-2 row-start-1 flex flex-wrap items-center justify-end gap-1.5 md:col-start-auto md:row-start-auto md:justify-start">
                      <Badge tone={INVOICE_STATUS_META[inv.status].tone}>{INVOICE_STATUS_META[inv.status].label}</Badge>
                      <PaymentStatusBadge status={inv.paymentStatus} overdue={inv.due === 'overdue'} paidWithoutRecord={inv.paidWithoutRecord} />
                    </span>
                    <span className="hidden text-right text-sm font-medium tabular-nums text-slate-800 md:block dark:text-slate-100">
                      {formatMoney(inv.total, inv.currency)}
                      {inv.paymentStatus === 'partial' && inv.remaining !== null && <span className="block text-[11px] font-normal text-slate-500">{formatMoney(inv.remaining, inv.currency)} left</span>}
                    </span>
                    <span className="col-span-2 text-sm font-medium tabular-nums text-slate-800 md:hidden dark:text-slate-100">
                      {formatMoney(inv.total, inv.currency)}
                      {inv.paymentStatus === 'partial' && inv.remaining !== null && <span className="ml-2 text-[11px] font-normal text-slate-500">{formatMoney(inv.remaining, inv.currency)} left</span>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {showMore}
          </>
        )}
      </Card>
      <p className="mt-4 text-xs leading-relaxed text-slate-400">The fiscal Fattura is the XML delivered through the Sistema di Interscambio (SdI). Nivello prepares the XML and a courtesy PDF; send the XML via the Agenzia delle Entrate portal, PEC or your accountant, then record the outcome here.</p>
    </div>
  )
}
