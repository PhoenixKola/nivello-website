import type {
  ClientDetail,
  ClientInput,
  ClientLinkEntity,
  ClientRow,
  SearchResponse,
  AdminUser,
  NotificationSnapshot,
  BillingMeta,
  BillingProfile,
  CredentialInput,
  InvoiceDetail,
  InvoiceInput,
  InvoiceStatus,
  InvoiceSummary,
  ProjectCredential,
  ProjectPayment,
  SdiStatus,
  UserBrief,
  AgendaItem,
  AnalyticsSummary,
  CalendarEvent,
  CalendarEventInput,
  LeadForgeStats,
  Batch,
  DashboardSummary,
  DuplicateItem,
  Health,
  HealthOverview,
  ImportPreview,
  InboxDetail,
  InboxStatus,
  InboxSummary,
  Proposal,
  Receivables,
  ProposalDetail,
  ProposalStatus,
  ProposalSummary,
  Project,
  ProjectDetail,
  ProjectList,
  ProjectMilestone,
  ProjectTask,
  Incident,
  Monitor,
  MonitorInput,
  ImportRow,
  LeadDetail,
  LeadFilters,
  LeadList,
  LeadSort,
  LeadSummary,
  Paged,
  SavedView,
  Tag
} from './types'
import type { CatalogService, CatalogServiceInput, ProjectTemplate, ProjectTemplateInput, TemplatePreview, TemplatesOverview } from './templates'

/** Proposal fields as the API accepts them: money as decimal amounts (the server converts to cents). */
export type ProposalInput = Omit<Proposal, 'id' | 'number' | 'status' | 'items' | 'sections' | 'milestones' | 'totals' | 'clientLogo' | 'versions' | 'createdAt' | 'updatedAt' | 'sentAt' | 'acceptedAt' | 'rejectedAt' | 'expiredAt'> & {
  items?: { description: string; details: string; quantity: number; unit: string; unitPrice: number; optional: boolean }[]
  sections: { id?: string; title: string; note: string; items: { id?: string; title: string; description: string; quantity: number; unit: string; unitPrice: number; optional: boolean }[] }[]
  milestones: { label: string; due: string; percent: number }[]
}

export type AdminSession = {
  authenticated: boolean
  mfaRequired: boolean
  expired: boolean
  csrfToken: string | null
  user: AdminUser | null
}

export type AdminLoginResult = {
  authenticated: boolean
  mfaRequired: boolean
  csrfToken: string | null
  usedRecoveryCode?: boolean
}

export type MfaStatus = {
  enabled: boolean
  enabledAt: string | null
  recoveryCodesRemaining: number
}

const BASE = '/admin-api'

export class ApiError extends Error {
  constructor(public code: string, message: string, public status: number, public details?: Record<string, unknown>) {
    super(message)
  }
}

let csrfToken: string | null = null
let onUnauthenticated: ((expired: boolean) => void) | null = null

export function setCsrfToken(token: string | null) {
  csrfToken = token
}

export function setUnauthenticatedHandler(handler: ((expired: boolean) => void) | null) {
  onUnauthenticated = handler
}

type RequestOptions = { method?: 'GET' | 'POST'; body?: unknown; form?: FormData; signal?: AbortSignal; raw?: boolean }

async function request<T>(endpoint: string, action: string, query: Record<string, string> = {}, options: RequestOptions = {}): Promise<T> {
  const params = new URLSearchParams({ action, ...query })
  const method = options.method ?? 'GET'
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (method !== 'GET' && csrfToken) headers['X-CSRF-Token'] = csrfToken
  let body: BodyInit | undefined
  if (options.form) body = options.form
  else if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(options.body)
  }

  let response: Response
  try {
    response = await fetch(`${BASE}/${endpoint}.php?${params}`, {
      method,
      headers,
      body,
      credentials: 'same-origin',
      signal: options.signal,
      cache: 'no-store'
    })
  } catch (error) {
    if ((error as Error).name === 'AbortError') throw error
    throw new ApiError('NETWORK_ERROR', 'Could not reach the admin API. Check your connection.', 0)
  }

  if (options.raw && response.ok) return response as unknown as T

  let payload: { ok: boolean; data?: T; error?: { code: string; message: string; details?: Record<string, unknown> } } | null = null
  try {
    payload = await response.json()
  } catch {
    throw new ApiError(
      'BAD_RESPONSE',
      response.status >= 500 ? 'The admin API failed. Is PHP running on this server?' : `Unexpected response (HTTP ${response.status}).`,
      response.status
    )
  }
  if (!payload?.ok) {
    const error = payload?.error ?? { code: 'UNKNOWN', message: 'Request failed.' }
    if (response.status === 401 && endpoint !== 'auth') onUnauthenticated?.(error.code === 'SESSION_EXPIRED')
    throw new ApiError(error.code, error.message, response.status, error.details)
  }
  return payload.data as T
}

const post = <T>(endpoint: string, action: string, body?: unknown) => request<T>(endpoint, action, {}, { method: 'POST', body: body ?? {} })

/** The browser's UTC offset in minutes; the server uses it to decide what "today" means. */
export const tzOffset = () => String(new Date().getTimezoneOffset())

export function filtersToQuery(filters: Partial<LeadFilters>): Record<string, string> {
  const query: Record<string, string> = {}
  for (const [key, value] of Object.entries(filters)) {
    if (Array.isArray(value)) {
      if (value.length) query[key] = value.join(',')
    } else if (typeof value === 'boolean') {
      if (value) query[key] = '1'
    } else if (value) {
      query[key] = String(value)
    }
  }
  return query
}

async function downloadCsv(body: unknown, fallbackName: string) {
  const response = await request<Response>('export', 'leads', {}, { method: 'POST', body, raw: true })
  const blob = await response.blob()
  const disposition = response.headers.get('Content-Disposition') ?? ''
  const name = /filename="([^"]+)"/.exec(disposition)?.[1] ?? fallbackName
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return Number(response.headers.get('X-Row-Count') ?? 0)
}

async function downloadResponse(response: Response, fallbackName: string) {
  const blob = await response.blob()
  const disposition = response.headers.get('Content-Disposition') ?? ''
  const name = /filename="([^"]+)"/.exec(disposition)?.[1] ?? fallbackName
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export const api = {
  session: () => request<AdminSession>('auth', 'session'),
  notifications: (force = false, signal?: AbortSignal) => request<NotificationSnapshot>('notifications', 'list', force ? { tzOffset: tzOffset(), force: '1' } : { tzOffset: tzOffset() }, { signal }),
  markNotificationsRead: (ids: string[]) => post<NotificationSnapshot>('notifications', 'mark-read', { ids }),
  markAllNotificationsRead: () => post<NotificationSnapshot>('notifications', 'mark-all-read'),
  login: (identifier: string, code: string, remember: boolean) => post<AdminLoginResult>('auth', 'login', { identifier, code, remember }),
  changeAccessCode: (current: string, next: string) => post<{ user: AdminUser }>('auth', 'change-access-code', { current, next }),
  setupInfo: (token: string) => request<{ displayName: string; login: string; title: string }>('auth', 'setup-info', { token }),
  setupStart: (token: string, accessCode: string) => post<{ secret: string; provisioningUri: string; displayName: string }>('auth', 'setup-start', { token, accessCode }),
  setupComplete: (token: string, token2: string) => post<AdminLoginResult & { recoveryCodes: string[] }>('auth', 'setup-complete', { token, token2 }),

  team: () => request<{ users: AdminUser[]; meId: string }>('users', 'list'),
  people: () => request<{ users: UserBrief[] }>('users', 'people'),
  createUser: (user: Pick<AdminUser, 'displayName' | 'title' | 'email' | 'login'>) => post<{ users: AdminUser[]; meId: string; created: AdminUser; setupUrl: string }>('users', 'create', { user }),
  updateUser: (id: string, user: Partial<Pick<AdminUser, 'displayName' | 'title' | 'email' | 'login'>>) => post<{ users: AdminUser[]; meId: string }>('users', 'update', { id, user }),
  setUserStatus: (id: string, status: 'active' | 'disabled', confirmSelf = false) => post<{ users: AdminUser[]; meId: string }>('users', 'set-status', { id, status, confirmSelf }),
  userSetupLink: (id: string, confirmSelf = false) => post<{ users: AdminUser[]; meId: string; setupUrl: string }>('users', 'setup-link', { id, confirmSelf }),

  credentials: (projectId: string) => request<{ credentials: ProjectCredential[]; problem: string | null }>('credentials', 'list', { projectId }),
  createCredential: (projectId: string, credential: CredentialInput) => post<{ credentials: ProjectCredential[]; problem: string | null }>('credentials', 'create', { projectId, credential }),
  updateCredential: (id: string, credential: CredentialInput) => post<{ credentials: ProjectCredential[]; problem: string | null }>('credentials', 'update', { id, credential }),
  revealCredential: (id: string) => post<{ id: string; secret: string; notes: string }>('credentials', 'reveal', { id }),
  deleteCredential: (id: string) => post<{ credentials: ProjectCredential[]; problem: string | null }>('credentials', 'delete', { id }),

  createPayment: (projectId: string, payment: Omit<Partial<ProjectPayment>, 'amount'> & { amount: number | string }, requestId: string, confirmOverpayment = false) =>
    post<ProjectDetail>('projects', 'payment-create', { projectId, payment, requestId, confirmOverpayment }),
  updatePayment: (projectId: string, id: string, payment: Omit<Partial<ProjectPayment>, 'amount'> & { amount: number | string }, confirmOverpayment = false) =>
    post<ProjectDetail>('projects', 'payment-update', { projectId, id, payment, confirmOverpayment }),
  deletePayment: (projectId: string, id: string) => post<ProjectDetail>('projects', 'payment-delete', { projectId, id }),
  allocatePayment: (projectId: string, id: string, invoiceId: string | null, confirmOverpayment = false) => post<ProjectDetail>('projects', 'payment-allocate', { projectId, id, invoiceId, confirmOverpayment }),
  receivables: () => request<{ currencies: Receivables }>('invoices', 'receivables'),

  invoices: (status: InvoiceStatus | 'all' | 'overdue', q = '', payment: 'all' | 'unpaid' | 'partial' | 'paid' | 'overdue' = 'all') =>
    request<{ invoices: InvoiceSummary[]; counts: Record<InvoiceStatus | 'overdue', number>; paymentCounts: Record<'unpaid' | 'partial' | 'paid' | 'overdue', number>; billingReady: boolean }>('invoices', 'list', { status, q, payment }),
  invoice: (id: string) => request<InvoiceDetail>('invoices', 'get', { id }),
  createInvoice: (invoice: InvoiceInput, from?: { proposalId?: string; projectId?: string; mode?: 'items' | 'percent'; percent?: number }) => post<InvoiceDetail>('invoices', 'create', { invoice, from }),
  updateInvoice: (id: string, invoice: InvoiceInput) => post<InvoiceDetail>('invoices', 'update', { id, invoice }),
  finalizeInvoice: (id: string) => post<InvoiceDetail>('invoices', 'finalize', { id }),
  invoiceStatus: (id: string, status: 'draft' | 'issued' | 'paid' | 'cancelled', extra: { recordPayment?: boolean; paymentDate?: string; reason?: string; confirmOverpayment?: boolean } = {}) =>
    post<InvoiceDetail>('invoices', 'set-status', { id, status, ...extra }),
  recordSdi: (id: string, sdi: { transmissionStatus: Exclude<SdiStatus, 'not_exported' | 'xml_generated'>; transmittedAt?: string | null; sdiIdentifier?: string; receiptAt?: string | null; rejectionReason?: string }) =>
    post<InvoiceDetail>('invoices', 'record-sdi', { id, ...sdi }),
  downloadInvoiceXml: async (id: string) => {
    const response = await request<Response>('invoices', 'xml', { id }, { raw: true })
    await downloadResponse(response, 'fattura.xml')
  },
  deleteInvoice: (id: string) => post<{ deleted: boolean }>('invoices', 'delete', { id }),
  billing: () => request<BillingMeta>('invoices', 'billing'),
  saveBilling: (profile: BillingProfile) => post<BillingMeta>('invoices', 'billing', { profile }),
  verifyMfa: (token: string) => post<AdminLoginResult>('auth', 'mfa-verify', { token }),
  logout: () => post<{ authenticated: boolean }>('auth', 'logout'),
  logoutEverywhere: () => post<{ authenticated: boolean }>('auth', 'logout-everywhere'),
  mfaStatus: () => request<MfaStatus>('auth', 'mfa-status'),
  startMfaEnrollment: (accessCode: string) => post<{ secret: string; provisioningUri: string; expiresIn: number }>('auth', 'mfa-enroll-start', { accessCode }),
  confirmMfaEnrollment: (token: string) => post<{ status: MfaStatus; recoveryCodes: string[] }>('auth', 'mfa-enroll-confirm', { token }),
  disableMfa: (accessCode: string, token: string) => post<MfaStatus>('auth', 'mfa-disable', { accessCode, token }),

  health: (refresh = false) => request<Health>('health', 'status', refresh ? { refresh: '1' } : {}),
  backupNow: () => post<{ file: string }>('health', 'backup'),

  dashboard: () => request<DashboardSummary>('dashboard', 'summary', { tzOffset: tzOffset() }),

  calendar: (from: string, to: string, signal?: AbortSignal) => request<{ from: string; to: string; today: string; items: AgendaItem[] }>('calendar', 'list', { from, to, tzOffset: tzOffset() }, { signal }),
  calendarEvent: (id: string) => request<{ event: CalendarEvent }>('calendar', 'event', { id }),
  createCalendarEvent: (event: CalendarEventInput) => post<{ event: CalendarEvent }>('calendar', 'event-create', { event }),
  updateCalendarEvent: (id: string, event: CalendarEventInput) => post<{ event: CalendarEvent }>('calendar', 'event-update', { id, event }),
  deleteCalendarEvent: (id: string) => post<{ deleted: boolean }>('calendar', 'event-delete', { id }),

  leads: (filters: Partial<LeadFilters>, page: number, pageSize: number, sort: LeadSort, dir: 'asc' | 'desc', signal?: AbortSignal, withIds = false) =>
    request<LeadList>(
      'leads',
      'list',
      { ...filtersToQuery(filters), page: String(page), pageSize: String(pageSize), sort, dir, tzOffset: tzOffset(), ...(withIds ? { withIds: '1' } : {}) },
      { signal }
    ),
  followUps: (bucket: 'overdue' | 'today' | 'upcoming' | 'done', page: number) =>
    request<Paged<LeadSummary> & { counts: Record<'overdue' | 'today' | 'upcoming' | 'done', number> }>('leads', 'followups', {
      bucket,
      page: String(page),
      tzOffset: tzOffset()
    }),
  leadStats: () => request<LeadForgeStats>('leads', 'stats', { tzOffset: tzOffset() }),
  lead: (id: string) => request<LeadDetail>('leads', 'get', { id }),
  createLead: (lead: Record<string, unknown>, force = false) => post<LeadDetail>('leads', 'create', { lead, force }),
  updateLead: (id: string, changes: Record<string, unknown>) => post<LeadDetail>('leads', 'update', { id, changes }),
  deleteLeads: (ids: string[]) => post<{ deleted: number }>('leads', 'delete', { ids }),
  bulk: (ids: string[], op: 'status' | 'priority' | 'followUp' | 'addTag' | 'removeTag', value: string | null) =>
    post<{ updated: number }>('leads', 'bulk', { ids, op, value }),
  addNote: (id: string, body: string) => post<LeadDetail>('leads', 'note', { id, body }),
  deleteNote: (noteId: string) => post<LeadDetail>('leads', 'delete-note', { noteId }),
  logContact: (id: string, payload: { type: string; outcome: string; followUpAt?: string | null; nextAction?: string }) =>
    post<LeadDetail>('leads', 'log-contact', { id, ...payload }),
  completeFollowUp: (id: string, next?: { at: string | null; nextAction?: string }) =>
    post<LeadDetail>('leads', 'complete-follow-up', { id, ...(next?.at ? { next: next.at } : {}), ...(next?.nextAction !== undefined ? { nextAction: next.nextAction } : {}) }),
  enrich: (id: string) => post<LeadDetail & { result: { instagram: string | null; status: string; error: string | null } }>('leads', 'enrich', { id }),

  startDiscovery: (params: Record<string, unknown>) => post<{ batch: Batch }>('discovery', 'start', params),
  discoveryStatus: (signal?: AbortSignal) => request<{ open: Batch[]; at: string }>('discovery', 'status', {}, { method: 'POST', body: {}, signal }),
  stopBatch: (id: string) => post<{ batch: Batch }>('discovery', 'stop', { id }),
  reconcileBatch: (id: string) => post<{ batch: Batch }>('discovery', 'reconcile', { id }),
  batches: (page: number, pageSize: number) => request<Paged<Batch> & { pageSize: number }>('batches', 'list', { page: String(page), pageSize: String(pageSize) }),
  batch: (id: string) => request<{ batch: Batch }>('batches', 'get', { id }),
  deleteBatch: (id: string, deleteLeads: boolean) => post<{ deleted: boolean; deletedLeads: number }>('batches', 'delete', { id, deleteLeads }),

  analytics: (from: string, to: string, signal?: AbortSignal) => request<AnalyticsSummary>('analytics', 'summary', { from, to }, { signal }),

  siteHealth: (signal?: AbortSignal) => request<HealthOverview>('site-health', 'list', {}, { signal }),
  monitor: (id: string) => request<{ monitor: Monitor; incidents: Incident[] }>('site-health', 'get', { id }),
  incidents: () => request<{ incidents: Incident[] }>('site-health', 'incidents'),
  createMonitor: (monitor: MonitorInput) => post<{ monitor: Monitor }>('site-health', 'create', { monitor }),
  updateMonitor: (id: string, monitor: Partial<MonitorInput>) => post<{ monitor: Monitor; incidents: Incident[] }>('site-health', 'update', { id, monitor }),
  deleteMonitor: (id: string) => post<{ deleted: boolean }>('site-health', 'delete', { id }),
  checkMonitor: (id: string) => post<{ monitor: Monitor; incidents: Incident[] }>('site-health', 'check', { id }),

  inbox: (status: InboxStatus | 'all', q: string, page: number) =>
    request<{ items: InboxSummary[]; total: number; page: number; pages: number; counts: Record<InboxStatus, number> }>('inbox', 'list', { status, q, page: String(page) }),
  inquiry: (id: string) => request<InboxDetail>('inbox', 'get', { id }),
  inquiryStatus: (id: string, status: InboxStatus) => post<InboxDetail>('inbox', 'status', { id, status }),
  inquiryNote: (id: string, body: string) => post<InboxDetail>('inbox', 'note', { id, body }),
  inquiryDeleteNote: (id: string, noteId: string) => post<InboxDetail>('inbox', 'delete-note', { id, noteId }),
  inquiryReplied: (id: string) => post<InboxDetail>('inbox', 'mark-replied', { id }),
  inquiryToLead: (id: string) => post<InboxDetail>('inbox', 'convert-lead', { id }),
  inquiryLinkLead: (id: string, leadId: string | null) => post<InboxDetail>('inbox', 'link-lead', { id, leadId }),
  inquiryToProject: (id: string) => post<InboxDetail>('inbox', 'create-project', { id }),
  inquiryLinkProject: (id: string, projectId: string | null) => post<InboxDetail>('inbox', 'link-project', { id, projectId }),
  deleteInquiry: (id: string) => post<{ deleted: boolean }>('inbox', 'delete', { id }),

  projects: (q = '') => request<ProjectList>('projects', 'list', { q }),
  project: (id: string) => request<ProjectDetail>('projects', 'get', { id }),
  createProject: (project: Partial<Project>) => post<ProjectDetail>('projects', 'create', { project }),
  updateProject: (id: string, changes: Partial<Project>) => post<ProjectDetail>('projects', 'update', { id, changes }),
  createProjectFromTemplate: (project: Partial<Project>, templateId: string) => post<ProjectDetail>('projects', 'create', { project, templateId }),
  applyProjectTemplate: (projectId: string, templateId: string, options: { baseDate?: string; confirmDuplicate?: boolean }) =>
    post<ProjectDetail>('projects', 'template-apply', { projectId, templateId, confirm: true, ...options }),
  templates: () => request<TemplatesOverview>('templates', 'list'),
  template: (id: string) => request<{ template: ProjectTemplate }>('templates', 'get', { id }),
  createTemplate: (template: ProjectTemplateInput) => post<{ template: ProjectTemplate } & TemplatesOverview>('templates', 'create', { template }),
  updateTemplate: (id: string, template: ProjectTemplateInput) => post<{ template: ProjectTemplate } & TemplatesOverview>('templates', 'update', { id, template }),
  duplicateTemplate: (id: string) => post<{ template: ProjectTemplate } & TemplatesOverview>('templates', 'duplicate', { id }),
  deleteTemplate: (id: string) => post<TemplatesOverview>('templates', 'delete', { id }),
  templatePreview: (id: string, projectId: string | null, baseDate?: string) => request<TemplatePreview>('templates', 'preview', { id, ...(projectId ? { projectId } : {}), ...(baseDate ? { baseDate } : {}) }),
  catalogServices: (q = '', signal?: AbortSignal) => request<{ services: CatalogService[] }>('templates', 'services', { q }, { signal }),
  createService: (service: CatalogServiceInput) => post<{ service: CatalogService } & TemplatesOverview>('templates', 'service-create', { service }),
  updateService: (id: string, service: Partial<CatalogServiceInput>) => post<{ service: CatalogService } & TemplatesOverview>('templates', 'service-update', { id, service }),
  deleteService: (id: string) => post<TemplatesOverview>('templates', 'service-delete', { id }),
  deleteProject: (id: string) => post<{ deleted: boolean }>('projects', 'delete', { id }),
  createProjectMilestone: (projectId: string, milestone: Partial<ProjectMilestone>) => post<ProjectDetail>('projects', 'milestone-create', { projectId, milestone }),
  updateProjectMilestone: (projectId: string, id: string, changes: Partial<ProjectMilestone>) => post<ProjectDetail>('projects', 'milestone-update', { projectId, id, changes }),
  reorderProjectMilestones: (projectId: string, ids: string[]) => post<ProjectDetail>('projects', 'milestone-reorder', { projectId, ids }),
  deleteProjectMilestone: (projectId: string, id: string) => post<ProjectDetail>('projects', 'milestone-delete', { projectId, id }),
  createProjectTask: (projectId: string, task: Partial<ProjectTask>) => post<ProjectDetail>('projects', 'task-create', { projectId, task }),
  updateProjectTask: (projectId: string, id: string, changes: Partial<ProjectTask>) => post<ProjectDetail>('projects', 'task-update', { projectId, id, changes }),
  deleteProjectTask: (projectId: string, id: string) => post<ProjectDetail>('projects', 'task-delete', { projectId, id }),

  proposals: (status: ProposalStatus | 'all', q = '') => request<{ proposals: ProposalSummary[]; counts: Record<ProposalStatus, number> }>('proposals', 'list', { status, q }),
  proposal: (id: string) => request<ProposalDetail>('proposals', 'get', { id }),
  createProposal: (proposal: Partial<ProposalInput>) => post<ProposalDetail>('proposals', 'create', { proposal }),
  updateProposal: (id: string, proposal: Partial<ProposalInput>) => post<ProposalDetail>('proposals', 'update', { id, proposal }),
  proposalStatus: (id: string, status: ProposalStatus, project: 'none' | 'create' | 'update' = 'none', createTasks = false) => post<ProposalDetail>('proposals', 'status', { id, status, project, createTasks }),
  duplicateProposal: (id: string) => post<ProposalDetail>('proposals', 'duplicate', { id }),
  deleteProposal: (id: string) => post<{ deleted: boolean }>('proposals', 'delete', { id }),
  uploadProposalLogo: (id: string, file: File) => {
    const form = new FormData()
    form.append('id', id)
    form.append('logo', file)
    return request<ProposalDetail>('proposals', 'upload-logo', {}, { method: 'POST', form })
  },
  removeProposalLogo: (id: string) => post<ProposalDetail>('proposals', 'remove-logo', { id }),
  archiveProposalFiles: (id: string, revision: number, docx: Blob, pdf: Blob) => {
    const form = new FormData()
    form.append('id', id)
    form.append('revision', String(revision))
    form.append('docx', docx, 'preventivo.docx')
    form.append('pdf', pdf, 'preventivo.pdf')
    return request<ProposalDetail>('proposals', 'archive-files', {}, { method: 'POST', form })
  },
  downloadProposalFile: async (id: string, revision: number, format: 'docx' | 'pdf') => {
    const response = await request<Response>('proposal-file', 'file', { id, revision: String(revision), format }, { raw: true })
    await downloadResponse(response, `preventivo.${format}`)
  },

  tags: () => request<{ tags: Tag[] }>('tags', 'list'),
  createTag: (name: string, color: string) => post<{ tag: Tag; tags: Tag[] }>('tags', 'create', { name, color }),
  updateTag: (id: string, name: string, color: string) => post<{ tags: Tag[] }>('tags', 'update', { id, name, color }),
  deleteTag: (id: string) => post<{ tags: Tag[] }>('tags', 'delete', { id }),

  views: () => request<{ views: SavedView[] }>('saved-views', 'list'),
  createView: (name: string, filters: LeadFilters) => post<{ view: SavedView; views: SavedView[] }>('saved-views', 'create', { name, filters }),
  renameView: (id: string, name: string) => post<{ views: SavedView[] }>('saved-views', 'update', { id, name }),
  updateViewFilters: (id: string, filters: LeadFilters) => post<{ views: SavedView[] }>('saved-views', 'update', { id, filters }),
  setDefaultView: (id: string | null) => post<{ views: SavedView[] }>('saved-views', 'set-default', { id }),
  deleteView: (id: string) => post<{ views: SavedView[] }>('saved-views', 'delete', { id }),

  duplicates: (page: number) => request<Paged<DuplicateItem>>('duplicates', 'list', { page: String(page) }),
  mergeDuplicate: (id: string, fields: string[]) => post<{ merged: string[] }>('duplicates', 'merge', { id, fields }),
  dismissDuplicate: (id: string) => post<{ dismissed: boolean }>('duplicates', 'dismiss', { id }),

  exportLeads: (target: { ids: string[] } | { batchId: string } | { filters: Partial<LeadFilters> }) => downloadCsv('filters' in target ? { ...target, tzOffset: Number(tzOffset()) } : target, 'nivello-leads.csv'),

  importPreview: (file: File) => {
    const form = new FormData()
    form.append('file', file)
    return request<ImportPreview>('import', 'preview', {}, { method: 'POST', form })
  },
  importEvaluate: (token: string, mapping: Record<string, string>) =>
    post<{ counts: ImportPreview['counts']; sample: ImportRow[] }>('import', 'evaluate', { token, mapping }),
  importCommit: (token: string, mapping: Record<string, string>) =>
    post<{ imported: number; duplicateCandidates: number; total: number; new: number; duplicate: number; invalid: number }>('import', 'commit', { token, mapping }),

  // Clients & global search
  search: (q: string, signal?: AbortSignal) => request<SearchResponse>('search', 'query', { q, perSource: '5' }, { signal }),
  clients: (q = '', page = 1, pageSize = 25, signal?: AbortSignal) =>
    request<{ items: ClientRow[]; total: number; page: number; pages: number }>('clients', 'list', { q, page: String(page), pageSize: String(pageSize) }, { signal }),
  client: (id: string) => request<ClientDetail>('clients', 'get', { id }),
  clientForRecord: (entity: ClientLinkEntity, id: string) => request<{ client: ClientRow | null }>('clients', 'for-record', { entity, id }),
  createClient: (client: ClientInput, force = false) => post<ClientDetail>('clients', 'create', { client, force }),
  createClientFrom: (entity: ClientLinkEntity, id: string, force = false) => post<ClientDetail>('clients', 'create-from', { entity, id, force }),
  updateClient: (id: string, client: ClientInput) => post<ClientDetail>('clients', 'update', { id, client }),
  deleteClient: (id: string) => post<{ deleted: boolean; unlinked: number }>('clients', 'delete', { id }),
  linkRecord: (entity: ClientLinkEntity, id: string, clientId: string | null) => post<{ changed: boolean; client: ClientRow | null }>('clients', 'link', { entity, id, clientId }),
  linkRecords: (clientId: string, items: { entity: ClientLinkEntity; id: string }[]) => post<ClientDetail & { linked: number }>('clients', 'link-many', { clientId, items }),
  createClientProject: (clientId: string, name?: string) => post<{ projectId: string }>('clients', 'create-project', { clientId, name }),
  createClientProposal: (clientId: string, title?: string) => post<{ proposalId: string }>('clients', 'create-proposal', { clientId, title })
}
