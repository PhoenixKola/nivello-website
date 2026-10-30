// Named zz-* on purpose: it sets the billing profile, which team-finance.spec.ts expects to be missing,
// so it must run after that file (Playwright runs files alphabetically).
import { expect, test } from '@playwright/test'
import { loginApi, type Api } from './helpers'

test.describe.configure({ mode: 'serial', timeout: 120_000 })

let api: Api
let projectId = ''
const client = { name: 'Reconcile Srl', vatNumber: '01234567897', taxCode: '', address: 'Via Po', streetNumber: '2', postalCode: '10123', city: 'Torino', province: 'TO', country: 'IT', pec: '', recipientCode: 'XYZ1234' }
const billing = { name: 'Studio Test S.r.l.', vatNumber: '01234567897', taxRegime: 'RF01', address: 'Via Roma', streetNumber: '1', postalCode: '20121', city: 'Milano', province: 'MI', country: 'IT' }

let seq = 0
const rid = () => `recon-req-${Date.now()}-${++seq}`

/** A finalized (ready) invoice for the project: 1 line, 22% VAT. total = amount * 1.22 */
async function readyInvoice(amount: string, extra: Record<string, unknown> = {}, project: string | null = projectId, currency = 'EUR') {
  const draft = await api.post('invoices.php?action=create', { invoice: {}, from: project ? { projectId: project } : {} })
  const id = draft.body.data.invoice.id as string
  const saved = await api.post('invoices.php?action=update', { id, invoice: { lines: [{ description: 'Servizio', quantity: 1, unitPrice: amount, vatRate: 22 }], client, dueDate: '2099-12-31', currency, projectId: project, ...extra } })
  expect(saved.status, JSON.stringify(saved.body)).toBe(200)
  const ready = await api.post('invoices.php?action=finalize', { id })
  expect(ready.status, JSON.stringify(ready.body)).toBe(200)
  return ready.body.data.invoice as { id: string; number: string; totals: { total: number } }
}

const pay = (amount: number | string, extra: Record<string, unknown> = {}, confirm = false, project = projectId) =>
  api.post('projects.php?action=payment-create', { projectId: project, payment: { amount, date: '2026-10-05', method: 'bank_transfer', ...extra }, requestId: rid(), confirmOverpayment: confirm })

/** Records a payment and returns it (the project view sorts by date, so look it up by a unique reference). */
async function payGet(amount: number | string, extra: Record<string, unknown> = {}, confirm = false) {
  const reference = `ref-${Date.now()}-${++seq}`
  const res = await pay(amount, { reference, ...extra }, confirm)
  expect(res.status, JSON.stringify(res.body)).toBe(200)
  return res.body.data.project.payments.find((p: { reference: string }) => p.reference === reference) as { id: string; linkedInvoiceId: string | null }
}

const project = async (id = projectId) => (await api.get(`projects.php?action=get&id=${id}`)).body.data
const invoice = async (id: string) => (await api.get(`invoices.php?action=get&id=${id}`)).body.data

test.beforeAll(async () => {
  api = await loginApi()
  expect((await api.post('invoices.php?action=billing', { profile: billing })).status).toBe(200)
  projectId = (await api.post('projects.php?action=create', { project: { name: 'Reconciliation project', clientName: 'Reconcile Srl', value: 100000, stage: 'development' } })).body.data.project.id
})

test('partial payments across one invoice: balance, status, no double count', async () => {
  const inv = await readyInvoice('1000') // 1220.00 = 122000
  expect(inv.totals.total).toBe(122000)
  let detail = await invoice(inv.id)
  expect(detail.invoice.balance).toMatchObject({ total: 122000, received: 0, remaining: 122000, paymentStatus: 'unpaid', overdue: false })

  const first = await pay(500, { linkedInvoiceId: inv.id })
  expect(first.status, JSON.stringify(first.body)).toBe(200)
  detail = await invoice(inv.id)
  expect(detail.invoice.balance).toMatchObject({ received: 50000, remaining: 72000, paymentStatus: 'partial', paymentCount: 1 })

  await pay(300, { linkedInvoiceId: inv.id, reference: 'CRO-2' })
  detail = await invoice(inv.id)
  expect(detail.invoice.balance).toMatchObject({ received: 80000, remaining: 42000, paymentStatus: 'partial', paymentCount: 2 })
  expect(detail.invoice.payments).toHaveLength(2)
  expect(detail.invoice.payments[0].recordedBy).toMatchObject({ displayName: 'Francesko CTO' })

  const p = await project()
  // Project paid counts each payment exactly once; invoiced is separate; the invoice is not a payment.
  expect(p.project.finance).toMatchObject({ paid: 80000, invoiced: 122000, contracted: 10000000 })
  expect(p.reconciliation.allocatedPaid).toBe(80000)
  expect(p.reconciliation.unallocatedPaid).toBe(0)
  const row = p.reconciliation.invoices.find((r: { id: string }) => r.id === inv.id)
  expect(row).toMatchObject({ received: 80000, remaining: 42000, paymentStatus: 'partial' })

  const finalPay = await pay(420, { linkedInvoiceId: inv.id })
  expect(finalPay.status).toBe(200)
  detail = await invoice(inv.id)
  expect(detail.invoice.balance).toMatchObject({ received: 122000, remaining: 0, paymentStatus: 'paid', paidWithoutRecord: 0 })
  expect((await project()).project.finance.paid).toBe(122000)
})

test('overpaying an invoice needs confirmation; unlinked payments stay unallocated', async () => {
  const inv = await readyInvoice('100') // 122.00
  const over = await pay(200, { linkedInvoiceId: inv.id })
  expect(over.status).toBe(409)
  expect(over.body.error.code).toBe('INVOICE_OVERPAYMENT')
  expect((await invoice(inv.id)).invoice.balance.received).toBe(0)
  expect((await pay(200, { linkedInvoiceId: inv.id }, true)).status).toBe(200)
  const detail = await invoice(inv.id)
  expect(detail.invoice.balance).toMatchObject({ received: 20000, remaining: 0, overpaid: true })
  const warnings = (await project()).reconciliation.warnings.map((w: { code: string }) => w.code)
  expect(warnings).toContain('INVOICE_OVERPAID')

  const before = (await project()).reconciliation.unallocatedPaid
  const looseId = (await payGet(50)).id
  const after = await project()
  expect(after.reconciliation.unallocatedPaid).toBe(before + 5000)
  expect(after.project.payments.find((x: { id: string }) => x.id === looseId).linkedInvoiceId).toBeNull()
})

test('allocate, re-allocate and unallocate a payment; audit trail records each change', async () => {
  const a = await readyInvoice('200') // 24400
  const b = await readyInvoice('200')
  const payment = await payGet(100)
  expect(payment.linkedInvoiceId).toBeNull()

  const toA = await api.post('projects.php?action=payment-allocate', { projectId, id: payment.id, invoiceId: a.id })
  expect(toA.status, JSON.stringify(toA.body)).toBe(200)
  expect((await invoice(a.id)).invoice.balance).toMatchObject({ received: 10000, paymentStatus: 'partial' })

  const toB = await api.post('projects.php?action=payment-allocate', { projectId, id: payment.id, invoiceId: b.id })
  expect(toB.status).toBe(200)
  expect((await invoice(a.id)).invoice.balance).toMatchObject({ received: 0, paymentStatus: 'unpaid' })
  expect((await invoice(b.id)).invoice.balance).toMatchObject({ received: 10000, paymentStatus: 'partial' })

  const none = await api.post('projects.php?action=payment-allocate', { projectId, id: payment.id, invoiceId: null })
  expect(none.status).toBe(200)
  expect((await invoice(b.id)).invoice.balance.received).toBe(0)

  const messages = (await project()).activities.map((x: { message: string }) => x.message).join('\n')
  expect(messages).toContain(`allocated to Fattura ${a.number}`)
  expect(messages).toContain(`allocated to Fattura ${b.number} (was Fattura ${a.number})`)
  expect(messages).toContain(`unallocated from Fattura ${b.number}`)
  const invoiceLog = (await invoice(b.id)).activities.map((x: { message: string }) => x.message).join('\n')
  expect(invoiceLog).toContain('allocated')
  expect(JSON.stringify((await project()).project.payments)).not.toContain(a.id) // no stale links left
})

test('allocation guards: other project, draft/cancelled invoice, currency mismatch, unknown ids', async () => {
  const otherProject = (await api.post('projects.php?action=create', { project: { name: 'Other project', clientName: 'Other', value: 5000 } })).body.data.project.id
  const foreign = await readyInvoice('50', {}, otherProject)
  const paymentId = (await payGet(10)).id
  const wrongProject = await api.post('projects.php?action=payment-allocate', { projectId, id: paymentId, invoiceId: foreign.id })
  expect(wrongProject.status).toBe(422)

  const draft = (await api.post('invoices.php?action=create', { invoice: {}, from: { projectId } })).body.data.invoice.id
  expect((await api.post('projects.php?action=payment-allocate', { projectId, id: paymentId, invoiceId: draft })).status).toBe(422)

  const usd = await readyInvoice('50', {}, projectId, 'USD')
  const mismatch = await api.post('projects.php?action=payment-allocate', { projectId, id: paymentId, invoiceId: usd.id })
  expect(mismatch.status).toBe(422)
  expect(mismatch.body.error.code).toBe('CURRENCY_MISMATCH')
  expect((await invoice(usd.id)).invoice.balance.received).toBe(0)

  expect((await api.post('projects.php?action=payment-allocate', { projectId, id: 'pay_0000000000000000', invoiceId: null })).status).toBe(404)
  expect((await api.post('projects.php?action=payment-allocate', { projectId, id: paymentId, invoiceId: 'inv_0000000000000000' })).status).toBe(422)
  // Creating a payment straight onto a foreign invoice is refused the same way.
  expect((await pay(5, { linkedInvoiceId: foreign.id })).status).toBe(422)
})

test('marking an invoice paid records only the missing amount, never a second payment', async () => {
  const inv = await readyInvoice('300') // 36600
  await pay(100, { linkedInvoiceId: inv.id }) // 10000 received already
  const paid = await api.post('invoices.php?action=set-status', { id: inv.id, status: 'paid', recordPayment: true, paymentDate: '2026-10-10', confirmOverpayment: true })
  expect(paid.status, JSON.stringify(paid.body)).toBe(200)
  expect(paid.body.data.invoice.balance).toMatchObject({ total: 36600, received: 36600, remaining: 0, paymentStatus: 'paid', paidWithoutRecord: 0 })
  const linked = (await project()).project.payments.filter((p: { linkedInvoiceId: string | null }) => p.linkedInvoiceId === inv.id)
  expect(linked.map((p: { amount: number }) => p.amount).sort((x: number, y: number) => x - y)).toEqual([10000, 26600])

  // Back to issued and paid again: nothing more is recorded.
  await api.post('invoices.php?action=set-status', { id: inv.id, status: 'issued' })
  await api.post('invoices.php?action=set-status', { id: inv.id, status: 'paid', recordPayment: true, paymentDate: '2026-10-11', confirmOverpayment: true })
  const again = (await project()).project.payments.filter((p: { linkedInvoiceId: string | null }) => p.linkedInvoiceId === inv.id)
  expect(again).toHaveLength(2)
  expect(invoiceReceived(await invoice(inv.id))).toBe(36600)

  // Deleting a recorded payment and re-marking paid records the gap again (the old request id is not reused).
  await api.post('invoices.php?action=set-status', { id: inv.id, status: 'issued' })
  const big = again.find((p: { amount: number }) => p.amount === 26600)
  await api.post('projects.php?action=payment-delete', { projectId, id: big.id })
  expect((await invoice(inv.id)).invoice.balance).toMatchObject({ received: 10000, remaining: 26600, paymentStatus: 'partial' })
  await api.post('invoices.php?action=set-status', { id: inv.id, status: 'paid', recordPayment: true, paymentDate: '2026-10-12', confirmOverpayment: true })
  expect((await invoice(inv.id)).invoice.balance).toMatchObject({ received: 36600, remaining: 0 })
})

const invoiceReceived = (detail: { invoice: { balance: { received: number } } }) => detail.invoice.balance.received

test('legacy-style "paid without payment record" is settled but never counted as a payment', async () => {
  const inv = await readyInvoice('400') // 48800
  const before = (await project()).project.finance.paid
  const paid = await api.post('invoices.php?action=set-status', { id: inv.id, status: 'paid', recordPayment: false, paymentDate: '2026-10-10' })
  expect(paid.status).toBe(200)
  expect(paid.body.data.warnings.join(' ')).toMatch(/without a payment record/)
  expect(paid.body.data.invoice.balance).toMatchObject({ received: 0, remaining: 0, paymentStatus: 'paid', paidWithoutRecord: 48800 })
  const after = await project()
  expect(after.project.finance.paid).toBe(before) // nothing invented
  expect(after.reconciliation.warnings.map((w: { code: string }) => w.code)).toContain('PAID_WITHOUT_RECORD')
  // Recording the real payment afterwards allocates it to the same invoice: no double count of the settled amount.
  await pay(488, { linkedInvoiceId: inv.id })
  expect((await invoice(inv.id)).invoice.balance).toMatchObject({ received: 48800, paidWithoutRecord: 0 })
  expect((await project()).project.finance.paid).toBe(before + 48800)
})

test('Unpaid / Partially paid / Paid / Overdue filters and receivables per currency', async () => {
  const proj = (await api.post('projects.php?action=create', { project: { name: 'Filter project', clientName: 'Filter Srl', value: 900000 } })).body.data.project.id
  const unpaid = await readyInvoice('100', { dueDate: '2099-01-01' }, proj)
  const partial = await readyInvoice('100', { dueDate: '2099-01-01' }, proj)
  const paid = await readyInvoice('100', { dueDate: '2099-01-01' }, proj)
  const overdue = await readyInvoice('100', { dueDate: '2026-10-05', issueDate: '2026-09-01' }, proj)
  await pay(50, { linkedInvoiceId: partial.id }, false, proj)
  await pay(122, { linkedInvoiceId: paid.id }, false, proj)

  const ids = async (filter: string) => (await api.get(`invoices.php?action=list&status=all&payment=${filter}`)).body.data.invoices.map((i: { id: string }) => i.id)
  expect(await ids('unpaid')).toEqual(expect.arrayContaining([unpaid.id, overdue.id]))
  expect(await ids('unpaid')).not.toContain(partial.id)
  expect(await ids('partial')).toContain(partial.id)
  expect(await ids('partial')).not.toContain(paid.id)
  expect(await ids('paid')).toContain(paid.id)
  expect(await ids('overdue')).toContain(overdue.id)
  expect(await ids('overdue')).not.toContain(unpaid.id)
  const list = (await api.get('invoices.php?action=list&status=all')).body.data
  expect(list.paymentCounts.partial).toBeGreaterThanOrEqual(1)
  expect(list.invoices.find((i: { id: string }) => i.id === partial.id)).toMatchObject({ paymentStatus: 'partial', received: 5000, remaining: 7200 })
  expect((await api.get('invoices.php?action=list&payment=bogus')).status).toBe(422)

  const receivables = (await api.get('invoices.php?action=receivables')).body.data.currencies
  expect(receivables.EUR.remaining).toBeGreaterThanOrEqual(12200 + 7200 + 12200)
  expect(receivables.EUR.overdueCount).toBeGreaterThanOrEqual(1)
  expect(receivables.USD).toBeDefined() // reported separately, never summed into EUR
})

test('an invoice with allocated payments cannot be cancelled; issued fiscal snapshots stay frozen', async () => {
  const inv = await readyInvoice('150')
  await pay(100, { linkedInvoiceId: inv.id })
  const blocked = await api.post('invoices.php?action=set-status', { id: inv.id, status: 'cancelled' })
  expect(blocked.status).toBe(409)
  expect(blocked.body.error.code).toBe('INVOICE_HAS_PAYMENTS')
  const before = (await invoice(inv.id)).invoice
  // Payments never touch the snapshot: numbers, client, supplier, lines and totals are unchanged.
  await pay(20, { linkedInvoiceId: inv.id })
  const after = (await invoice(inv.id)).invoice
  for (const key of ['number', 'client', 'supplier', 'lines', 'totals', 'vatSummary', 'issueDate', 'dueDate'] as const) {
    expect(after[key], key).toEqual(before[key])
  }
  expect((await api.post('invoices.php?action=update', { id: inv.id, invoice: { notes: 'late edit' } })).status).toBe(409)
})

test('existing payment edits keep their allocation; changing amount re-checks the invoice', async () => {
  const inv = await readyInvoice('100') // 12200
  const payment = await payGet(100, { linkedInvoiceId: inv.id })
  // Update without naming an invoice: the allocation is preserved, not silently dropped.
  const edit = await api.post('projects.php?action=payment-update', { projectId, id: payment.id, payment: { amount: 110, date: '2026-10-06', method: 'card' } })
  expect(edit.status, JSON.stringify(edit.body)).toBe(200)
  expect(edit.body.data.project.payments.find((p: { id: string }) => p.id === payment.id).linkedInvoiceId).toBe(inv.id)
  expect((await invoice(inv.id)).invoice.balance.received).toBe(11000)
  const tooMuch = await api.post('projects.php?action=payment-update', { projectId, id: payment.id, payment: { amount: 150, date: '2026-10-06', method: 'card' } })
  expect(tooMuch.status).toBe(409)
  expect(tooMuch.body.error.code).toBe('INVOICE_OVERPAYMENT')
  expect((await invoice(inv.id)).invoice.balance.received).toBe(11000)
  // Duplicate submits (same request id) never record twice.
  const requestId = rid()
  const send = () => api.post('projects.php?action=payment-create', { projectId, payment: { amount: 10, date: '2026-10-07', method: 'cash', linkedInvoiceId: inv.id }, requestId })
  await send()
  await send()
  expect((await invoice(inv.id)).invoice.balance.received).toBe(12000)
})

test('possible duplicate payments are flagged, not silently merged', async () => {
  const proj = (await api.post('projects.php?action=create', { project: { name: 'Dup project', clientName: 'Dup', value: 900000 } })).body.data.project.id
  await pay(77, { date: '2026-10-08' }, false, proj)
  await pay(77, { date: '2026-10-08' }, false, proj)
  const data = await project(proj)
  expect(data.project.payments).toHaveLength(2)
  expect(data.reconciliation.warnings.map((w: { code: string }) => w.code)).toContain('POSSIBLE_DUPLICATE_PAYMENT')
  expect(data.project.finance.paid).toBe(15400)
})
