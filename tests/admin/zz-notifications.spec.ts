import { expect, request, test, type APIRequestContext } from '@playwright/test'
import { ADMIN_BASE, loginApi, totp, type Api } from './helpers'

test.describe.configure({ mode: 'serial', timeout: 180_000 })

const NORA_CODE = 'nora-notification-code-42'
let owner: Api
let nora: APIRequestContext
let noraCsrf = ''
let noraId = ''
let ownerId = ''
let projectId = ''
const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))
const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10)

type Note = { id: string; type: string; title: string; body: string; link: { type: string; id: string; tab: string | null }; read: boolean }
type Snapshot = { items: Note[]; unread: number; total: number }

async function noraGet(path: string) {
  const res = await nora.get(`/admin-api/${path}`)
  return { status: res.status(), body: await res.json() }
}
async function noraPost(path: string, data: unknown = {}) {
  const res = await nora.post(`/admin-api/${path}`, { data, headers: { 'X-CSRF-Token': noraCsrf } })
  return { status: res.status(), body: await res.json() }
}
const noraList = async (force = true) => (await noraGet(`notifications.php?action=list${force ? '&force=1' : ''}`)).body.data as Snapshot
const ownerList = async () => (await owner.get('notifications.php?action=list&force=1')).body.data as Snapshot

test.beforeAll(async () => {
  test.setTimeout(120_000)
  owner = await loginApi()
  ownerId = (await owner.get('auth.php?action=session')).body.data.user.id

  // A second team member with a personal authenticator, set up through the one-time link.
  const created = await owner.post('users.php?action=create', { user: { displayName: 'Nora Notify', title: 'Designer', login: 'nora-notify', email: '' } })
  expect(created.status, JSON.stringify(created.body)).toBe(200)
  noraId = created.body.data.created.id
  const token = /token=([a-f0-9]{48})/.exec(created.body.data.setupUrl)![1]
  const anon = await request.newContext({ baseURL: ADMIN_BASE })
  const start = await (await anon.post('/admin-api/auth.php?action=setup-start', { data: { token, accessCode: NORA_CODE } })).json()
  const secret = start.data.secret as string
  expect((await anon.post('/admin-api/auth.php?action=setup-complete', { data: { token, token2: totp(secret) } })).status()).toBe(200)
  await anon.dispose()

  await pause(31_000) // the setup code is single use for its 30-second step
  nora = await request.newContext({ baseURL: ADMIN_BASE })
  const login = await nora.post('/admin-api/auth.php?action=login', { data: { identifier: 'nora-notify', code: NORA_CODE } })
  expect(login.status()).toBe(200)
  const verify = await nora.post('/admin-api/auth.php?action=mfa-verify', { data: { token: totp(secret) } })
  expect(verify.status()).toBe(200)
  noraCsrf = (await verify.json()).data.csrfToken

  projectId = (await owner.post('projects.php?action=create', { project: { name: 'Notify project', clientName: 'Notify Srl', stage: 'development' } })).body.data.project.id
})

test('notifications need a signed-in session', async () => {
  const anon = await request.newContext({ baseURL: ADMIN_BASE })
  expect((await anon.get('/admin-api/notifications.php?action=list')).status()).toBe(401)
  expect((await anon.post('/admin-api/notifications.php?action=mark-all-read', { data: {} })).status()).toBe(401)
  await anon.dispose()
})

test('assigning a task notifies only the assignee, once, with a deep link; self-assignment is silent', async () => {
  expect((await noraList()).total).toBe(0)
  const created = await owner.post('projects.php?action=task-create', { projectId, task: { title: 'Prepare mock-ups', assigneeUserId: noraId } })
  expect(created.status).toBe(200)
  const taskId = created.body.data.project.tasks[0].id

  const first = await noraList()
  expect(first.unread).toBe(1)
  expect(first.items[0]).toMatchObject({ type: 'task_assigned', read: false, link: { type: 'project', id: projectId, tab: 'tasks' } })
  expect(first.items[0].title).toContain('Francesko CTO')
  expect(first.items[0].body).toContain('Prepare mock-ups')
  // Repeated fetches (polling, refreshes) never add copies.
  await pause(3200)
  expect((await noraList()).total).toBe(1)
  expect((await noraList(false)).total).toBe(1)
  // The actor and other users see nothing for it.
  expect((await ownerList()).items.filter(n => n.body.includes('Prepare mock-ups'))).toHaveLength(0)

  // Self-assignment does not notify the assigner; editing without changing the assignee does not either.
  await owner.post('projects.php?action=task-create', { projectId, task: { title: 'Own task', assigneeUserId: ownerId } })
  await owner.post('projects.php?action=task-update', { projectId, id: taskId, changes: { priority: 'high' } })
  expect((await ownerList()).items.filter(n => n.type === 'task_assigned')).toHaveLength(0)
  expect((await noraList(false)).total).toBe(1)

  // Reassigning to the other admin notifies that admin, not the previous assignee.
  const moved = await noraPost('projects.php?action=task-update', { projectId, id: taskId, changes: { assigneeUserId: ownerId } })
  expect(moved.status).toBe(200)
  const mine = await ownerList()
  expect(mine.items.filter(n => n.type === 'task_assigned')).toHaveLength(1)
  expect(mine.items[0].title).toContain('Nora Notify')
  expect((await noraList(false)).total).toBe(1)
})

test('due and overdue reminders go to the assignee only and are idempotent; finished tasks are ignored', async () => {
  const dueToday = await owner.post('projects.php?action=task-create', { projectId, task: { title: 'Ship homepage copy', dueDate: day(0), assigneeUserId: noraId } })
  const overdue = await owner.post('projects.php?action=task-create', { projectId, task: { title: 'Send invoice draft', dueDate: day(-2), assigneeUserId: noraId } })
  expect(dueToday.status).toBe(200)
  expect(overdue.status).toBe(200)
  const finished = (await owner.post('projects.php?action=task-create', { projectId, task: { title: 'Already done', dueDate: day(-3), assigneeUserId: noraId, status: 'done' } })).body.data.project
  expect(finished.tasks.find((t: { title: string }) => t.title === 'Already done').status).toBe('done')
  await owner.post('projects.php?action=task-create', { projectId, task: { title: 'Unassigned and late', dueDate: day(-1) } })
  await owner.post('projects.php?action=task-create', { projectId, task: { title: 'Far away', dueDate: day(20), assigneeUserId: noraId } })

  await pause(3200)
  const list = await noraList()
  const reminders = list.items.filter(n => n.type === 'task_due' || n.type === 'task_overdue')
  expect(reminders.map(n => n.type).sort()).toEqual(['task_due', 'task_overdue'])
  expect(reminders.find(n => n.type === 'task_overdue')!.body).toContain('Send invoice draft')
  expect(reminders.find(n => n.type === 'task_due')!.title).toBe('Task due today')
  expect(reminders.some(n => /Already done|Unassigned|Far away/.test(n.body))).toBe(false)

  const total = list.total
  for (let i = 0; i < 2; i++) {
    await pause(3200)
    expect((await noraList()).total).toBe(total)
  }
  // The owner got none of Nora's reminders.
  expect((await ownerList()).items.some(n => /Send invoice draft|Ship homepage copy/.test(n.body))).toBe(false)
})

test('lead follow-ups notify the admin who scheduled them (account owner when unknown), never everyone', async () => {
  const past = new Date(Date.now() - 3 * 3600_000).toISOString()
  const earlier = new Date(Date.now() - 5 * 3600_000).toISOString()
  // Nora creates a lead and then schedules the follow-up herself.
  const scheduled = await noraPost('leads.php?action=create', { lead: { companyName: 'Scheduled by Nora Srl', phone: '+355 69 100 0001' } })
  expect(scheduled.status, JSON.stringify(scheduled.body)).toBe(200)
  const leadId = scheduled.body.data.lead.id
  expect((await noraPost('leads.php?action=update', { id: leadId, changes: { followUpAt: past } })).status).toBe(200)
  // A lead whose follow-up was set at creation has no recorded scheduler: it belongs to the account owner.
  const orphan = await noraPost('leads.php?action=create', { lead: { companyName: 'Unowned Follow-up Srl', phone: '+355 69 100 0002', followUpAt: earlier } })
  expect(orphan.status, JSON.stringify(orphan.body)).toBe(200)

  await pause(3200)
  const mine = await noraList()
  const noraLead = mine.items.filter(n => n.type === 'lead_followup')
  expect(noraLead).toHaveLength(1)
  expect(noraLead[0]).toMatchObject({ body: 'Scheduled by Nora Srl', link: { type: 'lead', id: leadId } })

  const theirs = (await ownerList()).items.filter(n => n.type === 'lead_followup')
  expect(theirs.map(n => n.body)).toContain('Unowned Follow-up Srl')
  expect(theirs.map(n => n.body)).not.toContain('Scheduled by Nora Srl')

  // Repeated fetches never duplicate a follow-up reminder.
  const before = (await noraList()).total
  await pause(3200)
  expect((await noraList()).total).toBe(before)
})

test('read state is per user: mark read, mark all read, and other users’ ids are ignored', async () => {
  const snapshot = await noraList(false)
  expect(snapshot.unread).toBeGreaterThan(1)
  const target = snapshot.items[0]
  const marked = await noraPost('notifications.php?action=mark-read', { ids: [target.id] })
  expect(marked.status).toBe(200)
  expect(marked.body.data.unread).toBe(snapshot.unread - 1)
  expect(marked.body.data.items.find((n: Note) => n.id === target.id).read).toBe(true)

  // The owner cannot mark Nora's notification read by guessing its id.
  const ownerSnapshot = await ownerList()
  const stranger = snapshot.items.find(n => !n.read && n.id !== target.id)!
  const attempt = await owner.post('notifications.php?action=mark-read', { ids: [stranger.id] })
  expect(attempt.status).toBe(200)
  expect(attempt.body.data.unread).toBe(ownerSnapshot.unread)
  expect((await noraList(false)).unread).toBe(snapshot.unread - 1)
  expect((await owner.post('notifications.php?action=mark-read', { ids: ['not-an-id'] })).status).toBe(422)

  const all = await noraPost('notifications.php?action=mark-all-read')
  expect(all.body.data.unread).toBe(0)
  expect((await noraList(false)).unread).toBe(0)
  expect((await ownerList()).unread).toBe(ownerSnapshot.unread)
  // Reading never resurrects reminders.
  await pause(3200)
  expect((await noraList()).unread).toBe(0)
})

test('a disabled user receives nothing and loses access; assignments to them are refused', async () => {
  expect((await owner.post('users.php?action=set-status', { id: noraId, status: 'disabled' })).status).toBe(200)
  expect((await noraGet('notifications.php?action=list')).status).toBe(401)
  expect((await noraPost('notifications.php?action=mark-all-read')).status).toBe(401)
  const refused = await owner.post('projects.php?action=task-create', { projectId, task: { title: 'For a disabled user', assigneeUserId: noraId } })
  expect(refused.status).toBe(422)
  expect((await ownerList()).items.some(n => n.body.includes('For a disabled user'))).toBe(false)
  await nora.dispose()
})
