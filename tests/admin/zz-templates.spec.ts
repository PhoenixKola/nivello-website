import { expect, test } from '@playwright/test'
import { ADMIN_BASE, loginApi, type Api } from './helpers'

test.describe.configure({ mode: 'serial', timeout: 120_000 })

let api: Api
const ref: Record<string, any> = {}

const day = (offset: number) => {
  const d = new Date(Date.now() + offset * 86_400_000)
  return d.toISOString().slice(0, 10)
}

const collectIds = (value: unknown) => {
  const found: string[] = []
  const walk = (v: unknown) => {
    if (Array.isArray(v)) v.forEach(walk)
    else if (v && typeof v === 'object') {
      for (const [k, x] of Object.entries(v)) {
        if (k === 'id' && typeof x === 'string') found.push(x)
        else walk(x)
      }
    }
  }
  walk(value)
  return found
}

test.beforeAll(async () => {
  api = await loginApi()
})

test.describe('project templates', () => {
  test('starter examples are seeded once, are editable and carry no dates or money', async () => {
    const first = await api.get('templates.php?action=list')
    expect(first.status).toBe(200)
    const names = first.body.data.templates.filter((t: any) => t.builtin).map((t: any) => t.name)
    expect(names).toEqual(expect.arrayContaining(['Website', 'Web application', 'E-commerce']))
    const second = await api.get('templates.php?action=list')
    expect(second.body.data.templates.map((t: any) => t.id)).toEqual(first.body.data.templates.map((t: any) => t.id))
    const website = first.body.data.templates.find((t: any) => t.name === 'Website')
    const full = (await api.get(`templates.php?action=get&id=${website.id}`)).body.data.template
    expect(full.milestones.length).toBeGreaterThan(2)
    expect(full.tasks.length).toBeGreaterThan(4)
    expect([...full.milestones, ...full.tasks].every((x: any) => x.dueOffsetDays === null)).toBe(true)
    expect(JSON.stringify(full)).not.toMatch(/€|price|\d+\s?(EUR|USD)/i)
    ref.builtinWebsite = website.id

    // Deleting a starter example is permanent: it is not re-seeded on the next read.
    const copy = await api.post('templates.php?action=duplicate', { id: ref.builtinWebsite })
    expect(copy.body.data.template.builtin).toBe(false)
    const ecommerce = first.body.data.templates.find((t: any) => t.name === 'E-commerce')
    expect((await api.post('templates.php?action=delete', { id: ecommerce.id })).status).toBe(200)
    const after = await api.get('templates.php?action=list')
    expect(after.body.data.templates.some((t: any) => t.name === 'E-commerce' && t.builtin)).toBe(false)
    await api.post('templates.php?action=delete', { id: copy.body.data.template.id })
  })

  test('create validates the structure and update/duplicate never share data', async () => {
    const bad = (template: Record<string, unknown>) => api.post('templates.php?action=create', { template })
    expect((await bad({ name: '' })).status).toBe(422)
    expect((await bad({ name: 'X', milestones: [{ key: 'a', title: 'A' }], tasks: [{ title: 'T', milestoneKey: 'nope' }] })).status).toBe(422)
    expect((await bad({ name: 'X', milestones: [{ key: 'a', title: 'A', dueOffsetDays: 99999 }] })).status).toBe(422)
    expect((await bad({ name: 'X', tasks: [{ title: 'T', priority: 'critical' }] })).status).toBe(422)
    expect((await bad({ name: 'X', tasks: [{ title: '' }] })).status).toBe(422)

    const created = await api.post('templates.php?action=create', {
      template: {
        name: 'Launch kit',
        description: 'Test template',
        milestones: [
          { key: 'plan', title: 'Plan', dueOffsetDays: 7 },
          { key: 'ship', title: 'Ship', dueOffsetDays: 21 }
        ],
        tasks: [
          { title: 'Write brief', description: 'Use the shared doc', priority: 'high', dueOffsetDays: 2, milestoneKey: 'plan' },
          { title: 'Deploy', priority: 'urgent', dueOffsetDays: 20, milestoneKey: 'ship' },
          { title: 'Unscheduled housekeeping' }
        ]
      }
    })
    expect(created.status, JSON.stringify(created.body)).toBe(200)
    const t = created.body.data.template
    expect(t).toMatchObject({ name: 'Launch kit', enabled: true, builtin: false, milestoneCount: 2, taskCount: 3 })
    ref.template = t.id

    const copy = await api.post('templates.php?action=duplicate', { id: ref.template })
    const copyId = copy.body.data.template.id
    expect(copyId).not.toBe(ref.template)
    expect(copy.body.data.template.name).toBe('Launch kit (copy)')
    await api.post('templates.php?action=update', { id: copyId, template: { name: 'Changed', milestones: [{ key: 'only', title: 'Only' }], tasks: [] } })
    const original = (await api.get(`templates.php?action=get&id=${ref.template}`)).body.data.template
    expect(original.milestones.map((m: any) => m.title)).toEqual(['Plan', 'Ship'])
    expect(original.tasks).toHaveLength(3)
    await api.post('templates.php?action=delete', { id: copyId })
    expect((await api.get(`templates.php?action=get&id=${copyId}`)).status).toBe(404)
  })

  test('preview, explicit confirmation, fresh ids, relations, due dates and the duplicate-application guard', async () => {
    const project = (await api.post('projects.php?action=create', { project: { name: 'Template target', clientName: 'Rossi Studio' } })).body.data.project
    ref.project = project.id
    // Existing work stays untouched.
    await api.post('projects.php?action=task-create', { projectId: project.id, task: { title: 'Pre-existing task' } })

    const base = day(10)
    const preview = await api.get(`templates.php?action=preview&id=${ref.template}&projectId=${project.id}&baseDate=${base}`)
    expect(preview.status, JSON.stringify(preview.body)).toBe(200)
    expect(preview.body.data.milestones.map((m: any) => [m.title, m.dueDate])).toEqual([['Plan', day(17)], ['Ship', day(31)]])
    expect(preview.body.data.tasks).toHaveLength(3)
    expect(preview.body.data.tasks[0]).toMatchObject({ title: 'Write brief', milestoneTitle: 'Plan', dueDate: day(12) })
    expect(preview.body.data.tasks[2]).toMatchObject({ milestoneTitle: null, dueDate: null })
    expect(preview.body.data.existing).toEqual({ milestones: 0, tasks: 1 })
    expect(preview.body.data.alreadyApplied).toEqual([])
    // Preview is read-only.
    expect((await api.get(`projects.php?action=get&id=${project.id}`)).body.data.project.milestones).toHaveLength(0)

    const noConfirm = await api.post('projects.php?action=template-apply', { projectId: project.id, templateId: ref.template, baseDate: base })
    expect(noConfirm.status).toBe(409)
    expect(noConfirm.body.error.code).toBe('CONFIRMATION_REQUIRED')
    expect((await api.get(`projects.php?action=get&id=${project.id}`)).body.data.project.milestones).toHaveLength(0)

    const applied = await api.post('projects.php?action=template-apply', { projectId: project.id, templateId: ref.template, baseDate: base, confirm: true })
    expect(applied.status, JSON.stringify(applied.body)).toBe(200)
    const p = applied.body.data.project
    expect(p.milestones.map((m: any) => [m.title, m.status, m.dueDate, m.order])).toEqual([['Plan', 'not_started', day(17), 0], ['Ship', 'not_started', day(31), 1]])
    expect(p.tasks.map((x: any) => x.title)).toEqual(['Pre-existing task', 'Write brief', 'Deploy', 'Unscheduled housekeeping'])
    const [plan, ship] = p.milestones
    const byTitle = Object.fromEntries(p.tasks.map((x: any) => [x.title, x]))
    expect(byTitle['Write brief']).toMatchObject({ milestoneId: plan.id, priority: 'high', description: 'Use the shared doc', dueDate: day(12), status: 'todo' })
    expect(byTitle['Deploy']).toMatchObject({ milestoneId: ship.id, priority: 'urgent', dueDate: day(30) })
    expect(byTitle['Unscheduled housekeeping']).toMatchObject({ milestoneId: null, dueDate: null })
    expect(byTitle['Pre-existing task'].milestoneId).toBeNull()
    expect(p.appliedTemplates).toHaveLength(1)
    expect(p.appliedTemplates[0]).toMatchObject({ templateId: ref.template, milestones: 2, tasks: 3 })
    expect(applied.body.data.activities.some((a: any) => a.type === 'template_applied')).toBe(true)
    ref.firstIds = collectIds([p.milestones, p.tasks])

    const again = await api.post('projects.php?action=template-apply', { projectId: project.id, templateId: ref.template, confirm: true })
    expect(again.status).toBe(409)
    expect(again.body.error.code).toBe('TEMPLATE_ALREADY_APPLIED')
    expect(again.body.error.details.runs).toHaveLength(1)
    expect((await api.get(`projects.php?action=get&id=${project.id}`)).body.data.project.tasks).toHaveLength(4)
    const preview2 = await api.get(`templates.php?action=preview&id=${ref.template}&projectId=${project.id}`)
    expect(preview2.body.data.alreadyApplied).toHaveLength(1)

    const twice = await api.post('projects.php?action=template-apply', { projectId: project.id, templateId: ref.template, baseDate: base, confirm: true, confirmDuplicate: true })
    expect(twice.status).toBe(200)
    expect(twice.body.data.project.milestones).toHaveLength(4)
    expect(twice.body.data.project.tasks).toHaveLength(7)
    const everyId = collectIds([twice.body.data.project.milestones, twice.body.data.project.tasks])
    expect(new Set(everyId).size).toBe(everyId.length)
    // Second copy's tasks point at the second copy's milestones.
    const second = twice.body.data.project
    const secondDeploy = second.tasks.filter((x: any) => x.title === 'Deploy')[1]
    expect(second.milestones.find((m: any) => m.id === secondDeploy.milestoneId)?.templateRunId).toBe(secondDeploy.templateRunId)
  })

  test('template edits never rewrite projects; copies share no ids; disabled templates cannot be applied; calendar sees the tasks', async () => {
    await api.post('templates.php?action=update', { id: ref.template, template: { name: 'Launch kit v2', milestones: [{ key: 'x', title: 'Totally different' }], tasks: [] } })
    const project = (await api.get(`projects.php?action=get&id=${ref.project}`)).body.data.project
    expect(project.milestones.map((m: any) => m.title)).toEqual(['Plan', 'Ship', 'Plan', 'Ship'])
    expect(project.appliedTemplates[0].templateName).toBe('Launch kit')

    const other = (await api.post('projects.php?action=create', { project: { name: 'Second target' } })).body.data.project
    await api.post('templates.php?action=update', { id: ref.template, template: { milestones: [{ key: 'a', title: 'A', dueOffsetDays: 1 }], tasks: [{ title: 'Task A', milestoneKey: 'a', dueOffsetDays: 3 }] } })
    const applied = await api.post('projects.php?action=template-apply', { projectId: other.id, templateId: ref.template, baseDate: day(0), confirm: true })
    const otherIds = collectIds([applied.body.data.project.milestones, applied.body.data.project.tasks])
    expect(otherIds.filter(id => ref.firstIds.includes(id))).toEqual([])

    const cal = await api.get(`calendar.php?action=list&from=${day(0)}&to=${day(30)}`)
    expect(cal.status).toBe(200)
    expect(JSON.stringify(cal.body.data.items)).toContain('Task A')

    await api.post('templates.php?action=update', { id: ref.template, template: { enabled: false } })
    const blocked = await api.post('projects.php?action=template-apply', { projectId: other.id, templateId: ref.template, confirm: true, confirmDuplicate: true })
    expect(blocked.status).toBe(422)
    await api.post('templates.php?action=update', { id: ref.template, template: { enabled: true } })
  })

  test('a project can be created from a template in one atomic step', async () => {
    const before = (await api.get('projects.php?action=list')).body.data.projects.length
    const created = await api.post('projects.php?action=create', { project: { name: 'Born from template', startDate: day(5) }, templateId: ref.template })
    expect(created.status, JSON.stringify(created.body)).toBe(200)
    const p = created.body.data.project
    expect(p.milestones.map((m: any) => [m.title, m.dueDate])).toEqual([['A', day(6)]])
    expect(p.tasks[0]).toMatchObject({ title: 'Task A', dueDate: day(8), milestoneId: p.milestones[0].id })
    expect(p.appliedTemplates).toHaveLength(1)

    await api.post('templates.php?action=update', { id: ref.template, template: { enabled: false } })
    const disabled = await api.post('projects.php?action=create', { project: { name: 'Should not exist' }, templateId: ref.template })
    expect(disabled.status).toBe(422)
    const missing = await api.post('projects.php?action=create', { project: { name: 'Should not exist' }, templateId: 'ptpl_0000000000000000' })
    expect(missing.status).toBe(404)
    const after = (await api.get('projects.php?action=list')).body.data.projects
    expect(after.length).toBe(before + 1)
    expect(after.some((x: any) => x.name === 'Should not exist')).toBe(false)

    // Deleting the template leaves every project as it was.
    expect((await api.post('templates.php?action=delete', { id: ref.template })).status).toBe(200)
    expect((await api.get(`projects.php?action=get&id=${p.id}`)).body.data.project.tasks).toHaveLength(1)
  })
})

test.describe('service catalog', () => {
  test('CRUD, validation, search and caps', async () => {
    const bad = (service: Record<string, unknown>) => api.post('templates.php?action=service-create', { service })
    expect((await bad({ title: '' })).status).toBe(422)
    expect((await bad({ title: 'X', unit: 'parsec' })).status).toBe(422)
    expect((await bad({ title: 'X', unitPrice: -5 })).status).toBe(422)
    expect((await bad({ title: 'X', unitPrice: 10, currency: 'XXX' })).status).toBe(422)
    expect((await bad({ title: 'X', quantity: 0 })).status).toBe(422)

    const created = await api.post('templates.php?action=service-create', {
      service: { title: 'Brand identity', description: 'Logo and guidelines', unit: 'fixed', unitPrice: 1200.5, currency: 'EUR', category: 'Design' }
    })
    expect(created.status, JSON.stringify(created.body)).toBe(200)
    expect(created.body.data.service).toMatchObject({ title: 'Brand identity', unitPrice: 120050, currency: 'EUR', unit: 'fixed', quantity: 1, enabled: true })
    ref.service = created.body.data.service
    const noPrice = await api.post('templates.php?action=service-create', { service: { title: 'Consulting', unit: 'hour', quantity: 4, category: 'Advisory' } })
    expect(noPrice.body.data.service).toMatchObject({ unitPrice: null, currency: null, unit: 'hour', quantity: 4 })
    ref.service2 = noPrice.body.data.service.id

    const search = await api.get('templates.php?action=services&q=identi')
    expect(search.body.data.services.map((s: any) => s.title)).toEqual(['Brand identity'])
    expect((await api.get('templates.php?action=services&category=Advisory')).body.data.services.map((s: any) => s.title)).toEqual(['Consulting'])
    expect((await api.get('templates.php?action=list')).body.data.categories).toEqual(expect.arrayContaining(['Advisory', 'Design']))

    // A partial update keeps the stored price (cents are not re-multiplied).
    const upd = await api.post('templates.php?action=service-update', { id: ref.service.id, service: { description: 'Logo, palette and guidelines' } })
    expect(upd.body.data.service).toMatchObject({ unitPrice: 120050, description: 'Logo, palette and guidelines' })

    await api.post('templates.php?action=service-update', { id: ref.service2, service: { enabled: false } })
    expect((await api.get('templates.php?action=services&q=consult')).body.data.services).toEqual([])
    expect((await api.get('templates.php?action=services&q=consult&all=1')).body.data.services).toHaveLength(1)
    expect((await api.post('templates.php?action=service-delete', { id: ref.service2 })).status).toBe(200)
    expect((await api.post('templates.php?action=service-delete', { id: ref.service2 })).status).toBe(404)
  })

  test('catalog values are copied: later catalog edits never change saved Preventivi or their totals', async () => {
    const s = ref.service
    const proposal = await api.post('proposals.php?action=create', {
      proposal: {
        title: 'Catalog copy',
        clientCompany: 'Copy Srl',
        // The editor copies title, description, unit and price into an editable line.
        items: [
          { description: s.title, details: s.description, quantity: s.quantity, unit: s.unit, unitPrice: s.unitPrice / 100 },
          { description: 'Client-specific line', quantity: 2, unit: 'day', unitPrice: 300 }
        ],
        tax: { label: 'VAT', rate: 22 }
      }
    })
    expect(proposal.status, JSON.stringify(proposal.body)).toBe(200)
    const before = proposal.body.data.proposal
    expect(before.items[0].unitPrice).toBe(120050)
    expect(before.totals.subtotal).toBe(120050 + 60000)

    await api.post('templates.php?action=service-update', { id: s.id, service: { title: 'Renamed', unitPrice: 9999, currency: 'EUR' } })
    const afterEdit = (await api.get(`proposals.php?action=get&id=${before.id}`)).body.data.proposal
    expect(afterEdit.items[0]).toMatchObject({ description: 'Brand identity', unitPrice: 120050 })
    expect(afterEdit.totals).toEqual(before.totals)

    await api.post('templates.php?action=service-delete', { id: s.id })
    const afterDelete = (await api.get(`proposals.php?action=get&id=${before.id}`)).body.data.proposal
    expect(afterDelete.items[0].description).toBe('Brand identity')
    expect(afterDelete.totals).toEqual(before.totals)
    await api.post('proposals.php?action=delete', { id: before.id })
  })

  test('endpoints require authentication and CSRF', async () => {
    const { request } = await import('@playwright/test')
    const anon = await request.newContext({ baseURL: ADMIN_BASE })
    expect((await anon.get('/admin-api/templates.php?action=list')).status()).toBe(401)
    expect((await anon.post('/admin-api/templates.php?action=service-create', { data: { service: { title: 'x' } } })).status()).toBe(401)
    const noCsrf = await api.ctx.post('/admin-api/templates.php?action=service-create', { data: { service: { title: 'x' } } })
    expect(noCsrf.status()).toBe(403)
    await anon.dispose()
  })
})
