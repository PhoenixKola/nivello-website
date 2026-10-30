'use client'

import { useEffect, useState } from 'react'
import { AlertTriangle, CheckCircle2, CircleDashed, CircleDot, Clock3 } from 'lucide-react'
import { api, ApiError } from '@/lib/admin/api'
import { formatDay, formatMoney } from '@/lib/admin/format'
import type { Invoice, InvoiceBalance, InvoiceDetail, PaymentStatus, ProjectDetail, ProjectPayment, Receivables } from '@/lib/admin/types'
import { useAdmin } from '../../AdminContext'
import { Badge } from '../../ui/Badge'
import { Card, CardHeader } from '../../ui/Card'
import { Select } from '../../ui/Listbox'
import { Block } from '../../ui/Layout'
import { ConfirmDialog } from '../../ui/Overlay'
import { useToast } from '../../ui/Toast'
import { cx, divide, focusRing } from '../../ui/styles'
import { PAYMENT_METHOD_LABEL } from '../invoices/meta'

const STATUS_META: Record<PaymentStatus, { label: string; tone: 'slate' | 'amber' | 'green'; icon: typeof CircleDashed }> = {
  unpaid: { label: 'Unpaid', tone: 'slate', icon: CircleDashed },
  partial: { label: 'Partially paid', tone: 'amber', icon: CircleDot },
  paid: { label: 'Paid', tone: 'green', icon: CheckCircle2 }
}

/** Payment state of a Fattura: icon + label (never colour alone), plus Overdue and "no payment record" flags. */
export function PaymentStatusBadge({ status, overdue, paidWithoutRecord }: { status: PaymentStatus | null; overdue?: boolean; paidWithoutRecord?: number }) {
  if (!status) return null
  const meta = STATUS_META[status]
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <Badge tone={meta.tone}>
        <span className="inline-flex items-center gap-1">
          <meta.icon aria-hidden="true" className="h-3 w-3" />
          {meta.label}
        </span>
      </Badge>
      {overdue && (
        <Badge tone="red">
          <span className="inline-flex items-center gap-1">
            <Clock3 aria-hidden="true" className="h-3 w-3" />
            Overdue
          </span>
        </Badge>
      )}
      {status === 'paid' && !!paidWithoutRecord && <Badge tone="slate">No payment record</Badge>}
    </span>
  )
}

/** Allocates a received payment to a Fattura (or clears it). Overpaying an invoice asks for confirmation. */
export function AllocateControl({ detail, payment, onChange }: { detail: ProjectDetail; payment: ProjectPayment; onChange: (detail: ProjectDetail) => void }) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState<{ invoiceId: string | null; message: string } | null>(null)
  const options = detail.reconciliation.invoices.filter(i => i.currency === payment.currency || i.id === payment.linkedInvoiceId)
  if (!options.length && !payment.linkedInvoiceId) return <span className="text-xs text-slate-400">Unallocated</span>

  const allocate = async (invoiceId: string | null, confirmOverpayment = false) => {
    setBusy(true)
    try {
      onChange(await api.allocatePayment(detail.project.id, payment.id, invoiceId, confirmOverpayment))
      setConfirm(null)
      toast.success(invoiceId ? 'Payment allocated' : 'Payment unallocated')
    } catch (err) {
      if (err instanceof ApiError && err.code === 'INVOICE_OVERPAYMENT') setConfirm({ invoiceId, message: err.message })
      else toast.error('Not allocated', (err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Select
        size="sm"
        label={`Allocate payment of ${formatMoney(payment.amount, payment.currency)} to a Fattura`}
        className="mt-1 max-w-[13rem]"
        disabled={busy}
        value={payment.linkedInvoiceId ?? ''}
        onChange={v => allocate(v || null)}
        options={[{ value: '', label: 'Unallocated' }, ...options.map(i => ({ value: i.id, label: `Fattura ${i.number ?? ''} · ${formatMoney(i.total, i.currency)}` }))]}
      />
      <ConfirmDialog
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        title="Allocate more than the invoice total?"
        description={confirm?.message}
        confirmLabel="Allocate anyway"
        onConfirm={() => allocate(confirm?.invoiceId ?? null, true)}
      />
    </>
  )
}

/** Per-Fattura balances for the project, unallocated money and reconciliation warnings. */
export function ReconciliationPanel({ detail }: { detail: ProjectDetail }) {
  const { navigate } = useAdmin()
  const { invoices, warnings, unallocatedPaid, allocatedPaid } = detail.reconciliation
  const currency = detail.project.currency
  if (!invoices.length && !warnings.length) return null
  return (
    <div className="space-y-4">
      {warnings.length > 0 && (
        <div role="status" aria-label="Reconciliation warnings" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-100">
          <p className="flex items-center gap-2 font-semibold">
            <AlertTriangle aria-hidden="true" className="h-4 w-4" />
            Check these payments and invoices
          </p>
          <ul className="mt-1 list-disc space-y-0.5 pl-6">
            {warnings.map((w, i) => (
              <li key={`${w.code}-${i}`}>{w.message}</li>
            ))}
          </ul>
        </div>
      )}
      {invoices.length > 0 && (
        <Block title="Invoices and balances" description="Each Fattura is settled by payments allocated to it. Invoices are never payments.">
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[36rem] text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400 dark:border-white/[0.06] dark:text-slate-500">
                  <th scope="col" className="px-5 py-2.5">Fattura</th>
                  <th scope="col" className="px-3 py-2.5 text-right">Total</th>
                  <th scope="col" className="px-3 py-2.5 text-right">Received</th>
                  <th scope="col" className="px-3 py-2.5 text-right">Remaining</th>
                  <th scope="col" className="px-5 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className={divide}>
                {invoices.map(row => (
                  <tr key={row.id} className="hover:bg-slate-50/70 dark:hover:bg-white/[0.02]">
                    <td className="px-5 py-3">
                      <button type="button" onClick={() => navigate('proposals', { doc: 'invoices', invoice: row.id })} className={cx('cursor-pointer rounded text-left font-medium text-slate-900 hover:underline dark:text-white', focusRing)}>
                        {row.number ? `Fattura ${row.number}` : 'Fattura'}
                      </button>
                      {row.dueDate && <span className="block text-xs text-slate-500">due {formatDay(row.dueDate)}</span>}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums">{formatMoney(row.total, row.currency)}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-emerald-700 dark:text-emerald-300">{formatMoney(row.received, row.currency)}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-right font-medium tabular-nums">{formatMoney(row.remaining, row.currency)}</td>
                    <td className="px-5 py-3">
                      <PaymentStatusBadge status={row.paymentStatus} overdue={row.overdue} paidWithoutRecord={row.paidWithoutRecord} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500 dark:border-white/[0.06]">
            Payments allocated to Fatture: {formatMoney(allocatedPaid, currency)} · not allocated: {formatMoney(unallocatedPaid, currency)}. Unallocated money still counts as paid for the project.
          </p>
        </Block>
      )}
    </div>
  )
}

/** Read-only balance and linked payments inside the Fattura editor. */
export function InvoiceBalancePanel({ invoice }: { invoice: Invoice }) {
  const { navigate } = useAdmin()
  const b: InvoiceBalance = invoice.balance
  if (b.paymentStatus === null) return null
  return (
    <Card>
      <CardHeader title="Payments" description="Money received for this Fattura" actions={<PaymentStatusBadge status={b.paymentStatus} overdue={b.overdue} paidWithoutRecord={b.paidWithoutRecord} />} />
      <dl className="grid grid-cols-3 gap-px px-5 pb-3 pt-3 text-sm">
        <div>
          <dt className="text-xs text-slate-500">Total</dt>
          <dd className="tabular-nums">{formatMoney(b.total, b.currency)}</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Received</dt>
          <dd className="tabular-nums text-emerald-700 dark:text-emerald-300">{formatMoney(b.received, b.currency)}</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Remaining</dt>
          <dd className="font-semibold tabular-nums">{formatMoney(b.remaining, b.currency)}</dd>
        </div>
      </dl>
      {b.paidWithoutRecord > 0 && <p className="px-5 pb-3 text-xs text-slate-500">Marked paid, but {formatMoney(b.paidWithoutRecord, b.currency)} has no payment record. Record or allocate the payment on the project Finance tab.</p>}
      {b.overpaid && <p className="px-5 pb-3 text-xs text-amber-700 dark:text-amber-300">More has been allocated than the invoice total.</p>}
      {invoice.payments.length > 0 && (
        <ul className={cx('border-t border-slate-100 dark:border-white/[0.06]', divide)}>
          {invoice.payments.map(p => (
            <li key={p.id} className="flex items-baseline justify-between gap-3 px-5 py-2 text-sm">
              <span className="min-w-0">
                <span className="block text-slate-800 dark:text-slate-100">{p.date ? formatDay(p.date) : '—'} · {PAYMENT_METHOD_LABEL[p.method]}</span>
                <span className="block truncate text-xs text-slate-500">{[p.reference, p.recordedBy?.displayName].filter(Boolean).join(' · ') || ' '}</span>
              </span>
              <span className="tabular-nums">{formatMoney(p.amount, p.currency)}</span>
            </li>
          ))}
        </ul>
      )}
      {invoice.projectId && (
        <div className="border-t border-slate-100 px-5 py-3 dark:border-white/[0.06]">
          <button type="button" onClick={() => navigate('projects', { project: invoice.projectId as string, tab: 'finance' })} className={cx('cursor-pointer rounded text-xs font-medium text-slate-600 hover:underline dark:text-slate-300', focusRing)}>
            Manage payments on the project Finance tab
          </button>
        </div>
      )}
    </Card>
  )
}

/** Unpaid and overdue Fatture per currency (never converted), for the Overview. Hidden when nothing is owed. */
export function ReceivablesSummary() {
  const { navigate, dataVersion } = useAdmin()
  const [data, setData] = useState<Receivables | null>(null)
  useEffect(() => {
    let cancelled = false
    api
      .receivables()
      .then(result => !cancelled && setData(result.currencies))
      .catch(() => !cancelled && setData(null))
    return () => {
      cancelled = true
    }
  }, [dataVersion])
  const rows = Object.entries(data ?? {})
  if (!rows.length) return null
  return (
    <Card>
      <CardHeader title="Fatture to collect" description="Unpaid balance per currency" />
      <ul className={cx('mt-2 px-2 pb-2', divide)}>
        {rows.map(([currency, r]) => (
          <li key={currency}>
            <button type="button" onClick={() => navigate('proposals', { doc: 'invoices', payment: r.overdueCount ? 'overdue' : 'unpaid' })} className={cx('flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-white/[0.04]', focusRing)}>
              <span className="min-w-0">
                <span className="block text-sm font-semibold tabular-nums text-slate-900 dark:text-white">{formatMoney(r.remaining, currency)}</span>
                <span className="block text-xs text-slate-500">
                  {r.count} open · {r.partialCount} partly paid
                </span>
              </span>
              {r.overdueCount > 0 && <Badge tone="red">{r.overdueCount} overdue · {formatMoney(r.overdueRemaining, currency)}</Badge>}
            </button>
          </li>
        ))}
      </ul>
    </Card>
  )
}

export type { InvoiceDetail }
