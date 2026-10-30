import { expect, request, test } from '@playwright/test'
import { ADMIN_BASE, loginApi, type Api } from './helpers'

test.describe.configure({ mode: 'serial', timeout: 120_000 })

let api: Api
const ref: Record<string, string> = {}

test.beforeAll(async () => {
  api = await loginApi()
})

async function leadFor(company: string, extra: Record<string, unknown> = {}) {
  const res = await api.post('leads.php?action=create', { lead: { companyName: company, city: 'Torino', country: 'Italy', ...extra } })
  expect(res.status, JSON.stringify(res.body)).toBe(200)
  return res.body.data.lead.id as string
}

test.describe('clients', () => {
  test('requires a session and CSRF; unknown ids and bad input are rejected', async () => {
    const anon = await request.newContext({ baseURL: ADMIN_BASE })
    expect((await anon.get('/admin-api/clients.php?action=list')).status()).toBe(401)
    expect((await anon.get('/admin-api/search.php?action=query&q=acme')).status()).toBe(401)
    const noCsrf = await api.ctx.post('/admin-api/clients.php?action=create', { data: { client: { name: 'X' } } })
    expect(noCsrf.status()).toBe(403)
    expect((await api.post('clients.php?action=create', { client: { name: '' } })).status).toBe(422)
    expect((await api.post('clients.php?action=create', { client: { name: 'Bad', email: 'nope' } })).status).toBe(422)
    expect((await api.get('clients.php?action=get&id=cli_0000000000000000')).status).toBe(404)
    expect((await api.get('clients.php?action=get&id=bogus')).status).toBe(422)
    expect((await api.post('clients.php?action=link', { entity: 'bogus', id: 'x', clientId: null })).status).toBe(422)
  })

  test('create, update and a similar-client warning that never merges by itself', async () => {
    const created = await api.post('clients.php?action=create', { client: { name: 'Cantina Valpolicella S.r.l.', contactName: 'Anna Verdi', email: 'Anna@Cantina.example', phone: '+39 045 123 4567', sector: 'Wine' } })
    expect(created.status, JSON.stringify(created.body)).toBe(200)
    const client = created.body.data.client
    expect(client.id).toMatch(/^cli_[a-f0-9]{16}$/)
    expect(client.email).toBe('anna@cantina.example')
    ref.client = client.id

    // Same email -> 409 with the suggestion; nothing is created or merged.
    const dup = await api.post('clients.php?action=create', { client: { name: 'Other name', email: 'anna@cantina.example' } })
    expect(dup.status).toBe(409)
    expect(dup.body.error.code).toBe('SIMILAR_CLIENT')
    expect(dup.body.error.details.similar[0]).toMatchObject({ id: ref.client, reason: 'Same email' })
    expect((await api.post('clients.php?action=create', { client: { name: '  CANTINA   valpolicella S.r.l. ' } })).status).toBe(409)
    expect((await api.post('clients.php?action=create', { client: { name: 'Cantina Valpolicella S.r.l.' } })).body.error.details.similar[0].reason).toBe('Same name')

    // Explicit "create anyway" works and yields a separate record.
    const forced = await api.post('clients.php?action=create', { client: { name: 'Other name', email: 'anna@cantina.example' }, force: true })
    expect(forced.status).toBe(200)
    expect(forced.body.data.client.id).not.toBe(ref.client)
    ref.second = forced.body.data.client.id

    const updated = await api.post('clients.php?action=update', { id: ref.client, client: { contactName: 'Anna Verdi-Rossi', clientCode: 'cv' } })
    expect(updated.body.data.client).toMatchObject({ contactName: 'Anna Verdi-Rossi', clientCode: 'CV', name: 'Cantina Valpolicella S.r.l.' })
    const list = await api.get('clients.php?action=list&q=valpolicella')
    expect(list.body.data.items.map((c: any) => c.id)).toEqual([ref.client])
  })

  test('linking is explicit: suggestions are only proposals; link, relink, unlink and legacy records keep working', async () => {
    ref.leadMatch = await leadFor('Cantina Valpolicella S.r.l.', { email: 'sales@other.example' })
    ref.leadEmail = await leadFor('Totally Different Name', { email: 'anna@cantina.example' })
    ref.leadOther = await leadFor('Unrelated Bakery')

    // Nothing links automatically.
    const lead = (await api.get(`leads.php?action=get&id=${ref.leadMatch}`)).body.data.lead
    expect(lead.clientId ?? null).toBeNull()

    const detail = (await api.get(`clients.php?action=get&id=${ref.client}`)).body.data
    const suggested = detail.suggestions.map((s: any) => `${s.id}:${s.reason}`)
    expect(suggested).toContain(`${ref.leadMatch}:Same name`)
    expect(suggested).toContain(`${ref.leadEmail}:Same email`)
    expect(detail.suggestions.map((s: any) => s.id)).not.toContain(ref.leadOther)
    expect(detail.related.leads).toEqual([])

    const bulk = await api.post('clients.php?action=link-many', { clientId: ref.client, items: [{ entity: 'lead', id: ref.leadMatch }, { entity: 'lead', id: ref.leadEmail }] })
    expect(bulk.body.data.linked).toBe(2)
    expect(bulk.body.data.related.leads.map((l: any) => l.id).sort()).toEqual([ref.leadMatch, ref.leadEmail].sort())
    // Suggestions no longer offer linked records.
    expect(bulk.body.data.suggestions.map((s: any) => s.id)).not.toContain(ref.leadMatch)

    // A record that belongs to another client is not moved by a bulk action; an explicit link moves it.
    const skipped = await api.post('clients.php?action=link-many', { clientId: ref.second, items: [{ entity: 'lead', id: ref.leadMatch }] })
    expect(skipped.body.data.linked).toBe(0)
    expect((await api.post('clients.php?action=link', { entity: 'lead', id: ref.leadMatch, clientId: ref.second })).body.data.changed).toBe(true)
    expect((await api.get(`clients.php?action=for-record&entity=lead&id=${ref.leadMatch}`)).body.data.client.id).toBe(ref.second)
    expect((await api.post('clients.php?action=link', { entity: 'lead', id: ref.leadMatch, clientId: ref.client })).body.data.changed).toBe(true)
    expect((await api.post('clients.php?action=link', { entity: 'lead', id: ref.leadMatch, clientId: ref.client })).body.data.changed).toBe(false)

    expect((await api.post('clients.php?action=link', { entity: 'lead', id: ref.leadMatch, clientId: 'cli_ffffffffffffffff' })).status).toBe(404)
    expect((await api.post('clients.php?action=link', { entity: 'lead', id: ref.leadMatch, clientId: null })).body.data.client).toBeNull()
    expect((await api.get(`clients.php?action=for-record&entity=lead&id=${ref.leadMatch}`)).body.data.client).toBeNull()
    // The unlinked lead is fully usable (legacy shape).
    expect((await api.post('leads.php?action=update', { id: ref.leadMatch, changes: { nextAction: 'Call' } })).status).toBe(200)
    await api.post('clients.php?action=link', { entity: 'lead', id: ref.leadMatch, clientId: ref.client })
  })

  test('create-from a record links it; projects, Preventivi and Fatture hang off the client', async () => {
    const lead = await leadFor('Osteria Nuova', { email: 'info@osteria.example', phone: '+39 011 555 0101', contactPerson: 'Luca Neri' })
    const from = await api.post('clients.php?action=create-from', { entity: 'lead', id: lead })
    expect(from.status, JSON.stringify(from.body)).toBe(200)
    ref.osteria = from.body.data.client.id
    expect(from.body.data.client).toMatchObject({ name: 'Osteria Nuova', contactName: 'Luca Neri', email: 'info@osteria.example' })
    expect(from.body.data.related.leads.map((l: any) => l.id)).toEqual([lead])
    expect((await api.post('clients.php?action=create-from', { entity: 'lead', id: lead })).body.error.code).toBe('ALREADY_LINKED')

    const project = await api.post('clients.php?action=create-project', { clientId: ref.osteria, name: 'Osteria website' })
    ref.project = project.body.data.projectId
    const proposal = await api.post('clients.php?action=create-proposal', { clientId: ref.osteria })
    expect(proposal.status, JSON.stringify(proposal.body)).toBe(200)
    ref.proposal = proposal.body.data.proposalId
    const p = (await api.get(`proposals.php?action=get&id=${ref.proposal}`)).body.data.proposal
    expect(p).toMatchObject({ clientId: ref.osteria, clientCompany: 'Osteria Nuova', clientName: 'Luca Neri', clientEmail: 'info@osteria.example', status: 'draft' })
    const prj = (await api.get(`projects.php?action=get&id=${ref.project}`)).body.data.project
    expect(prj).toMatchObject({ clientId: ref.osteria, clientName: 'Osteria Nuova', name: 'Osteria website' })

    // An invoice for the project, linked to the client explicitly.
    await api.post('invoices.php?action=billing', { profile: { name: 'Studio Test S.r.l.', vatNumber: '01234567897', taxRegime: 'RF01', address: 'Via Roma', streetNumber: '1', postalCode: '20121', city: 'Milano', province: 'MI', country: 'IT' } })
    const client = { name: 'Osteria Nuova S.r.l.', vatNumber: '01234567897', taxCode: '', address: 'Via Po', streetNumber: '2', postalCode: '10123', city: 'Torino', province: 'TO', country: 'IT', pec: '', recipientCode: 'XYZ1234' }
    const inv = await api.post('invoices.php?action=create', { invoice: { lines: [{ description: 'Sito', quantity: 1, unitPrice: '1000', vatRate: 22 }], client }, from: { projectId: ref.project } })
    expect(inv.status, JSON.stringify(inv.body)).toBe(200)
    ref.invoice = inv.body.data.invoice.id
    await api.post('clients.php?action=link', { entity: 'invoice', id: ref.invoice, clientId: ref.osteria })
    expect((await api.post('invoices.php?action=finalize', { id: ref.invoice })).status).toBe(200)

    const detail = (await api.get(`clients.php?action=get&id=${ref.osteria}`)).body.data
    expect(detail.related.projects[0]).toMatchObject({ id: ref.project, stage: 'lead' })
    expect(detail.related.proposals[0].id).toBe(ref.proposal)
    expect(detail.related.invoices[0]).toMatchObject({ id: ref.invoice, status: 'ready' })
    // Invoiced (ready counts) is reported per currency; nothing is paid or contracted yet.
    expect(detail.finance.EUR).toMatchObject({ invoiced: 122000, paid: 0, contracted: 0, outstanding: 0 })
    expect(detail.timeline.length).toBeGreaterThan(1)
  })

  test('editing a client never rewrites proposal or issued-invoice snapshots; deleting a client only unlinks', async () => {
    const before = (await api.get(`invoices.php?action=get&id=${ref.invoice}`)).body.data.invoice
    await api.post('clients.php?action=update', { id: ref.osteria, client: { name: 'Osteria Rinnovata', email: 'new@osteria.example', address: 'Via Nuova 9' } })
    const after = (await api.get(`invoices.php?action=get&id=${ref.invoice}`)).body.data.invoice
    expect(after.client).toEqual(before.client)
    expect(after.supplier).toEqual(before.supplier)
    expect(after.totals).toEqual(before.totals)
    expect(after.number).toBe(before.number)
    const p = (await api.get(`proposals.php?action=get&id=${ref.proposal}`)).body.data.proposal
    expect(p).toMatchObject({ clientCompany: 'Osteria Nuova', clientEmail: 'info@osteria.example' })
    expect((await api.get(`projects.php?action=get&id=${ref.project}`)).body.data.project.clientName).toBe('Osteria Nuova')

    // A numbered invoice keeps its content; only the link can change.
    expect((await api.post('invoices.php?action=update', { id: ref.invoice, invoice: { notes: 'late edit' } })).status).toBe(409)

    const deleted = await api.post('clients.php?action=delete', { id: ref.osteria })
    expect(deleted.body.data).toMatchObject({ deleted: true })
    expect(deleted.body.data.unlinked).toBeGreaterThanOrEqual(4)
    expect((await api.get(`invoices.php?action=get&id=${ref.invoice}`)).body.data.invoice.client).toEqual(before.client)
    expect((await api.get(`projects.php?action=get&id=${ref.project}`)).status).toBe(200)
    expect((await api.get(`clients.php?action=get&id=${ref.osteria}`)).status).toBe(404)
  })

  test('search finds records across sources with caps, grouping and no private data', async () => {
    const q = (text: string, extra = '') => api.get(`search.php?action=query&q=${encodeURIComponent(text)}${extra}`)

    const short = await q('a')
    expect(short.body.data.groups).toEqual([])
    const types = async (text: string, extra = '') => (await q(text, extra)).body.data.groups.map((g: any) => g.type)

    expect(await types('valpolicella')).toEqual(expect.arrayContaining(['client', 'lead']))
    const byEmail = await q('anna@cantina')
    expect(byEmail.body.data.groups.map((g: any) => g.type)).toEqual(expect.arrayContaining(['client', 'lead']))
    expect((await q('zzzz-no-such-record')).body.data.groups).toEqual([])
    // Case, accents of input and extra whitespace are tolerated; regex metacharacters are plain text.
    expect(await types('  CANTINA   valpolicella ')).toContain('client')
    expect((await q('.*')).status).toBe(200)
    expect((await q('(((')).status).toBe(200)
    expect((await q('x'.repeat(500))).status).toBe(200)

    // Caps: several leads with one shared word never exceed the per-source cap.
    for (let n = 0; n < 6; n++) await leadFor(`Capbakery ${n}`)
    const capped = (await q('capbakery', '&perSource=3')).body.data.groups.find((g: any) => g.type === 'lead')
    expect(capped.items).toHaveLength(3)
    const maxed = (await q('capbakery', '&perSource=99')).body.data.groups.find((g: any) => g.type === 'lead')
    expect(maxed.items.length).toBeLessThanOrEqual(8)

    // Tasks and milestones are found and point at their project.
    const project = (await api.post('projects.php?action=create', { project: { name: 'Searchable Project' } })).body.data.project.id
    const task = await api.post('projects.php?action=task-create', { projectId: project, task: { title: 'Zebra checklist' } })
    expect(task.status, JSON.stringify(task.body)).toBe(200)
    const found = (await q('zebra checklist')).body.data.groups.find((g: any) => g.type === 'task')
    expect(found.items[0]).toMatchObject({ title: 'Zebra checklist', parentId: project })
    expect((await types('searchable project'))).toContain('project')
  })

  test('search never returns vault secrets, billing/bank details, access codes or message bodies', async () => {
    const project = (await api.post('projects.php?action=create', { project: { name: 'Vault Holder' } })).body.data.project.id
    const secret = 'S3cr3t-Pa55w0rd-Marker'
    const cred = await api.post('credentials.php?action=create', { projectId: project, credential: { label: 'Hosting login', username: 'root-marker-user', secret, notes: 'private-note-marker' } })
    expect(cred.status, JSON.stringify(cred.body)).toBe(200)
    await api.post('invoices.php?action=billing', { profile: { name: 'Studio Test S.r.l.', vatNumber: '01234567897', taxRegime: 'RF01', address: 'Via Roma', streetNumber: '1', postalCode: '20121', city: 'Milano', province: 'MI', country: 'IT', iban: 'IT60X0542811101000000123456' } })
    const q = async (text: string) => JSON.stringify((await api.get(`search.php?action=query&q=${encodeURIComponent(text)}`)).body)
    for (const needle of ['S3cr3t', 'root-marker-user', 'private-note-marker', 'IT60X0542811101', 'Hosting login']) {
      const body = await q(needle)
      expect(body, needle).not.toContain(secret)
      expect(JSON.parse(body).data.groups).toEqual([])
    }
    const everything = await q('vault')
    expect(everything).not.toMatch(/secret|iban|accessCode|otp/i)
  })
})
