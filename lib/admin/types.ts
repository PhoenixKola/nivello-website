export type LeadStatus = 'new' | 'contacted' | 'follow_up' | 'interested' | 'proposal' | 'won' | 'lost'
export type LeadPriority = 'low' | 'normal' | 'high' | 'urgent'
export type CompanySize = 'unknown' | 'solo' | '2-10' | '11-50' | '51-200' | '200+'
export type ContactMethod = '' | 'phone' | 'whatsapp' | 'email' | 'instagram' | 'in_person' | 'other'
export type ContactLogType = 'call' | 'whatsapp' | 'email' | 'meeting' | 'other'
export type TagColor = 'blue' | 'gold' | 'purple' | 'green' | 'red' | 'teal' | 'pink' | 'slate'
export type SearchLanguage = 'en' | 'it' | 'sq' | 'de' | 'fr' | 'es'
export type BatchStatus = 'queued' | 'dispatching' | 'starting' | 'working' | 'retrying' | 'complete' | 'stopped' | 'exhausted' | 'error'

export type Lead = {
  id: string
  sourceId: string
  fingerprint: string
  companyName: string
  category: string
  categories: string[]
  address: string
  city: string
  country: string
  phone: string
  whatsapp: string
  website: string
  email: string
  instagram: string
  googleMapsUrl: string
  latitude: number | null
  longitude: number | null
  rating: number | null
  reviewCount: number | null
  contactPerson: string
  contactRole: string
  preferredContact: ContactMethod
  companySize: CompanySize
  priority: LeadPriority
  status: LeadStatus
  nextAction: string
  lastContactedAt: string | null
  followUpAt: string | null
  followUpCompletedAt: string | null
  tags: string[]
  source: 'discovery' | 'csv' | 'manual' | 'inbox'
  sourceBatchId: string | null
  sourceQuery: string
  sourceLang: string
  enrichment: { instagram?: 'pending' | 'found' | 'not_found' | 'failed'; instagramCheckedAt?: string }
  createdAt: string
  updatedAt: string
}

export type LeadSummary = Pick<
  Lead,
  | 'id' | 'companyName' | 'category' | 'city' | 'country' | 'phone' | 'whatsapp' | 'email' | 'website' | 'instagram'
  | 'googleMapsUrl' | 'contactPerson' | 'status' | 'priority' | 'tags' | 'followUpAt' | 'followUpCompletedAt'
  | 'nextAction' | 'updatedAt' | 'createdAt'
> & { score: number }

export type ScoreReason = { delta: number; label: string }
export type Score = { score: number; reasons: ScoreReason[] }

export type Note = { id: string; leadId: string; body: string; createdAt: string }
export type Activity = { id: string; leadId: string; type: string; message: string; at: string; companyName?: string | null; actorId?: string; actorName?: string }

export type LeadDetail = {
  lead: Lead
  score: Score
  notes: Note[]
  activities: Activity[]
  batch: { id: string; label: string; status: BatchStatus } | null
  pendingDuplicates: number
  related: LeadRelated
}

export type LeadFilters = {
  q: string
  status: LeadStatus[]
  priority: LeadPriority[]
  country: string
  city: string
  category: string
  tag: string
  batch: string
  noWebsite: boolean
  hasEmail: boolean
  hasInstagram: boolean
  followUpDue: boolean
  hasPhone: boolean
  hasWebsite: boolean
  minScore: number
  followUp: '' | FollowUpFilter
  createdFrom: string
  createdTo: string
}

export type FollowUpFilter = 'overdue' | 'today' | 'upcoming' | 'none'

export type LeadSort = 'updated' | 'created' | 'score' | 'company' | 'followUp'

export type LeadList = {
  items: LeadSummary[]
  total: number
  page: number
  pageSize: number
  pages: number
  facets: { countries: string[]; cities: string[]; categories: string[] }
  ids: string[] | null
}

export type Tag = { id: string; name: string; color: TagColor; count: number }
export type SavedView = { id: string; name: string; filters: LeadFilters; isDefault?: boolean; createdAt: string }

export type LeadForgeStats = {
  total: number
  active: number
  byStatus: Record<LeadStatus, number>
  followUps: { overdue: number; today: number; upcoming: number }
  scoreBands: { high: number; medium: number; low: number }
  converted: { proposal: number; project: number; won: number; accepted: number }
  rates: { toProposal: number | null; toProject: number | null; winRate: number | null }
  sources: { source: Lead['source']; leads: number; proposals: number; won: number }[]
  batches: { id: string; label: string; status: BatchStatus; checked: number; imported: number; inCrm: number; qualified: number; proposals: number }[]
}

export type BatchCounters = {
  checked: number
  imported: number
  duplicates: number
  rejected: number
  rejectedWebsite: number
  rejectedPhone: number
  rejectedInvalid: number
}

export type BatchPass = {
  index: number
  query: string
  lang: SearchLanguage
  depth: number
  maxTime?: number
  attempts?: number
  jobId?: string | null
  startedAt?: string
  scraperStatus?: string
  retryAfter?: string
  lastError?: string | null
  rows?: number
  imported?: number
  failed?: boolean
  error?: string
  finishedAt?: string
}

export type Batch = {
  id: string
  label: string
  isOpen: boolean
  createdAt: string
  updatedAt: string
  startedAt: string | null
  finishedAt: string | null
  status: BatchStatus
  params: {
    country: string
    city: string
    category: string
    target: number
    languages: SearchLanguage[]
    noWebsite: boolean
    requirePhone: boolean
    email: boolean
    instagram: boolean
  }
  planLength: number
  planIndex: number
  currentPass: BatchPass | null
  lastPass: BatchPass | null
  counters: BatchCounters
  passesCompleted: number
  passesFailed: number
  error: { code: string; message: string } | null
  runner: { state: 'ok' | 'degraded'; message: string | null }
  github: {
    segment: number
    runId: string | null
    runUrl: string | null
    runStatus: string | null
    dispatchedAt: string | null
    dispatchAttempts: number
    lastCallbackAt: string | null
    cancel: 'requested' | 'cancelled' | 'failed' | 'none' | null
  }
  events: { at: string; level: 'info' | 'warning' | 'success'; message: string }[]
}

export type Paged<T> = { items: T[]; total: number; page: number; pages: number }

export type Health = {
  api: { ok: boolean; time: string }
  storage: {
    ok: boolean
    error: string | null
    writable: boolean
    fileSize: number
    backupCount: number
    lastBackupFile: string | null
    lastBackupAt: string | null
    lastRecovery: { at: string; reason: string; restoredFrom: string; preservedAs: string | null } | null
  }
  discovery: DiscoveryHealth
  counts: { leads: number; batches: number; openBatches: number; tags: number; pendingDuplicates: number; newInquiries: number; siteIssues: number }
}

export type DiscoveryIssue = { code: string; message: string }

export type DiscoveryHealth = {
  available: boolean
  issues: DiscoveryIssue[]
  repo: string
  workflow: string
  ref: string
  callbackUrl: string
  tokenConfigured: boolean
  callbackSecretConfigured: boolean
  apiReachable: boolean | null
  workflowFound: boolean | null
  latestRun: { id: string; status: string; conclusion: string | null; htmlUrl: string | null; title: string | null; createdAt: string | null } | null
}

export type AgendaSource = 'lead' | 'task' | 'milestone' | 'project' | 'proposal' | 'event'
export type AgendaLink = { type: 'lead' | 'project' | 'proposal' | 'event' | 'inbox' | 'health'; id: string; tab: 'tasks' | 'milestones' | null }

/** A dated item derived from the record that owns it (or a manual Calendar event). */
export type AgendaItem = {
  id: string
  source: AgendaSource
  title: string
  context: string
  /** Local calendar day (YYYY-MM-DD). */
  date: string
  endDate: string | null
  /** Start instant for timed items; null for all-day items. */
  at: string | null
  endAt: string | null
  allDay: boolean
  done: boolean
  status: string
  link: AgendaLink
}

export type AttentionUrgency = 'overdue' | 'issue' | 'today' | 'new' | 'soon'
export type AttentionItem = Omit<AgendaItem, 'source'> & { source: AgendaSource | 'inbox' | 'health'; urgency: AttentionUrgency }

export type CalendarEventCategory = '' | 'meeting' | 'call' | 'deadline' | 'reminder' | 'other'
export type CalendarEvent = { id: string; title: string; start: string; end: string | null; allDay: boolean; notes: string; category: CalendarEventCategory; createdAt: string; updatedAt: string }
export type CalendarEventInput = Pick<CalendarEvent, 'title' | 'start' | 'end' | 'allDay' | 'notes' | 'category'>

export type Money = Partial<Record<Currency, number>>

export type DashboardSummary = {
  today: string
  totals: { leads: number; importedThisWeek: number }
  kpis: {
    activeProjects: number
    pipelineValue: Money
    proposalsAwaiting: number
    proposalsAwaitingValue: Money
    followUpsDue: number
    overdueTasks: number
    unreadInbox: number
    inboxFailed: number
  }
  attention: { items: AttentionItem[]; counts: Record<AttentionUrgency, number>; total: number }
  upcoming: AgendaItem[]
  pipeline: {
    leads: Record<LeadStatus, number>
    proposals: Record<ProposalStatus, { count: number; value: Money }>
    projects: Record<ProjectStage, number>
  }
  pendingDuplicates: number
  monitors: number | null
  feed: { id: string; entity: 'lead' | 'inbox' | 'project' | 'proposal'; entityId: string; message: string; at: string; label: string | null }[] | null
  analytics: { totals: AnalyticsSummary['totals']; series: { date: string; pageViews: number }[] } | null
}

export type DuplicateItem = {
  id: string
  reason: string
  source: 'discovery' | 'csv'
  createdAt: string
  candidate: Partial<Lead>
  existing: Partial<Lead> & { id: string; companyName: string }
  fills: string[]
}

export type ImportRow = {
  row: number
  status: 'new' | 'duplicate' | 'invalid'
  reason: string | null
  lead: Lead
  warnings: string[]
}

export type ImportPreview = {
  token: string
  fileName: string
  headers: string[]
  mapping: Record<string, string>
  fields: string[]
  counts: { total: number; new: number; duplicate: number; invalid: number }
  sample: ImportRow[]
}

export type CountItem = { label: string; count: number }

export type AnalyticsSummary = {
  from: string
  to: string
  totals: {
    pageViews: number
    sessions: number
    contactSubmits: number
    contactStarts: number
    contactAttempts: number
    contactErrors: number
    caseStudyContactClicks: number
    launcherStarts: number
    launcherCompletes: number
    caseStudyOpens: number
    ctaClicks: number
    contactConversionRate: number | null
    launcherConversionRate: number | null
  }
  previous: { pageViews: number; sessions: number; contactSubmits: number; launcherCompletes: number }
  series: { date: string; pageViews: number; sessions: number; contactSubmits: number; launcherCompletes: number }[]
  topPages: CountItem[]
  topLandingPages: CountItem[]
  topReferrers: CountItem[]
  devices: CountItem[]
  locales: CountItem[]
  countries: CountItem[]
  ctas: CountItem[]
  caseStudies: CountItem[]
  launcherOutcomes: CountItem[]
  contactSources: CountItem[]
  unreadableDays: string[]
}

export type MonitorState = 'healthy' | 'warning' | 'down' | 'paused' | 'pending'

export type MonitorCheck = { at: string; ok: boolean; status: number; ms: number | null; error: string | null; source: 'scheduled' | 'manual' }

export type Monitor = {
  id: string
  name: string
  url: string
  expectedStatus: number
  enabled: boolean
  notes: string
  createdAt: string
  updatedAt: string
  last: Omit<MonitorCheck, 'source'> | null
  lastSuccessAt: string | null
  lastFailureAt: string | null
  consecutiveFailures: number
  ssl: { expiresAt: string; issuer: string | null; checkedAt: string } | null
  state: MonitorState
  warnings: string[]
  sslDaysLeft: number | null
  uptime: number | null
  uptimeChecks: number
  avgMs: number | null
  recent: MonitorCheck[]
  openIncident: boolean
}

export type Incident = {
  id: string
  monitorId: string
  monitorName: string
  startedAt: string
  resolvedAt: string | null
  cause: string | null
  lastError: string | null
  failedChecks: number
}

export type HealthOverview = {
  monitors: Monitor[]
  counts: Record<MonitorState, number>
  openIncidents: Incident[]
  lastRun: { at: string; recorded: number } | null
}

export type MonitorInput = { name: string; url: string; expectedStatus: number; enabled: boolean; notes: string }

export type OpsActivity = { id: string; entity: string; entityId: string; type: string; message: string; meta: Record<string, unknown>; at: string; actorId?: string; actorName?: string }
export type LeadBrief = { id: string; companyName: string; status: LeadStatus; email: string }

export type InboxStatus = 'new' | 'replied' | 'qualified' | 'converted' | 'closed' | 'spam'

export type InboxSummary = {
  id: string
  name: string
  email: string
  company: string
  projectType: string
  budget: string
  status: InboxStatus
  delivery: 'delivered' | 'failed'
  leadId: string | null
  projectId: string | null
  createdAt: string
  excerpt: string
}

export type InboxItem = Omit<InboxSummary, 'excerpt'> & {
  submissionId: string
  timing: string
  deadline: string
  message: string
  brief: string
  source: string
  page: string
  locale: 'en' | 'it'
  notes: { id: string; body: string; createdAt: string }[]
  updatedAt: string
}

export type InboxDetail = { item: InboxItem; lead: LeadBrief | null; project: { id: string; name: string; stage: ProjectStage } | null; activities: OpsActivity[] }

export type ProjectStage = 'lead' | 'discovery' | 'proposal' | 'approved' | 'design' | 'development' | 'qa' | 'delivered' | 'maintenance' | 'archived'
export type Currency = 'EUR' | 'USD' | 'GBP' | 'CHF'
export type ProjectMilestoneStatus = 'not_started' | 'in_progress' | 'completed' | 'blocked'
export type ProjectTaskStatus = 'todo' | 'in_progress' | 'blocked' | 'done'
export type ProjectTaskPriority = 'low' | 'normal' | 'high' | 'urgent'

export type ProjectMilestone = {
  id: string
  projectId: string
  title: string
  description: string
  status: ProjectMilestoneStatus
  dueDate: string | null
  order: number
  createdAt: string
  updatedAt: string
  completedAt: string | null
  taskCount: number
  completedTaskCount: number
}

export type ProjectTask = {
  id: string
  projectId: string
  milestoneId: string | null
  proposalItemId: string | null
  title: string
  description: string
  status: ProjectTaskStatus
  priority: ProjectTaskPriority
  dueDate: string | null
  /** Legacy free-text assignee, kept for old tasks. */
  assignee: string
  assigneeUserId: string | null
  assigneeUser: UserBrief | null
  order: number
  createdAt: string
  updatedAt: string
  completedAt: string | null
  overdue: boolean
}

export type ProjectProgress = {
  hasTasks: boolean
  taskPercent: number | null
  milestonePercent: number | null
  completedTasks: number
  taskCount: number
  completedMilestones: number
  milestoneCount: number
  overdueTasks: number
  nextTask: ProjectTask | null
  nextMilestone: ProjectMilestone | null
}

export type Project = {
  id: string
  name: string
  clientName: string
  leadId: string | null
  inboxId: string | null
  proposalId: string | null
  stage: ProjectStage
  priority: LeadPriority
  value: number | null
  currency: Currency
  startDate: string | null
  targetDate: string | null
  deliveredDate: string | null
  nextAction: string
  notes: string
  links: { label: string; url: string }[]
  tags: string[]
  stageChangedAt: string
  createdAt: string
  updatedAt: string
  due: 'soon' | 'overdue' | null
  lead: LeadBrief | null
  proposalCount: number
  milestones: ProjectMilestone[]
  tasks: ProjectTask[]
  progress: ProjectProgress
  brandColors: BrandColor[]
  payments: ProjectPayment[]
  finance: ProjectFinance
}

export type BrandColor = { label: string; hex: string }

export type PaymentMethod = '' | 'bank_transfer' | 'card' | 'cash' | 'paypal' | 'other'

export type ProjectPayment = {
  id: string
  amount: number
  currency: Currency
  date: string
  method: PaymentMethod
  reference: string
  note: string
  linkedInvoiceId: string | null
  recordedByUserId: string | null
  createdAt: string
  updatedAt: string
}

export type ProjectFinance = {
  currency: Currency
  contracted: number | null
  contractedSource: 'project' | 'proposal' | null
  acceptedProposal: { id: string; number: string; total: number; currency: Currency } | null
  invoiced: number
  invoiceCount: number
  paid: number
  outstanding: number | null
  paidPercent: number | null
  overpaid: boolean
}

export type ProjectList = {
  projects: Project[]
  counts: Record<ProjectStage, number>
  stats: { active: number; dueSoon: number; overdue: number; pipelineValue: Partial<Record<Currency, number>> }
}

export type ProposalStatus = 'draft' | 'sent' | 'accepted' | 'rejected' | 'expired'
export type ProposalUnit = 'fixed' | 'hour' | 'day' | 'month' | 'item' | 'page'

export type ProposalSummary = {
  id: string
  number: string
  title: string
  status: ProposalStatus
  clientName: string
  clientCompany: string
  currency: Currency
  total: number
  issueDate: string
  validUntil: string | null
  pastValidity: boolean
  leadId: string | null
  projectId: string | null
  updatedAt: string
  sentAt: string | null
  acceptedAt: string | null
}

export type PaymentStatus = 'unpaid' | 'partial' | 'paid'

/** Derived balance of one Fattura: money received through allocated payments (same currency only). */
export type InvoiceBalance = {
  currency: Currency
  total: number
  received: number
  remaining: number
  paymentStatus: PaymentStatus | null
  overdue: boolean
  /** Marked paid but not backed by payment records; settled, never counted as received. */
  paidWithoutRecord: number
  overpaid: boolean
  paymentCount: number
  foreignPaymentCount: number
}

export type ReconciliationWarning = { code: string; message: string; paymentId?: string; paymentIds?: string[]; invoiceId?: string }

export type ProjectReconciliation = {
  invoices: (InvoiceBalance & { id: string; number: string | null; status: InvoiceStatus; dueDate: string | null })[]
  allocatedPaid: number
  unallocatedPaid: number
  currencies: Record<string, { invoiced: number; received: number; remaining: number; overdue: number }>
  warnings: ReconciliationWarning[]
}

export type Receivables = Record<string, { count: number; remaining: number; overdueCount: number; overdueRemaining: number; partialCount: number }>

export type ProjectDetail = { project: Project; inquiry: InboxSummary | null; proposals: ProposalSummary[]; invoices: InvoiceSummary[]; reconciliation: ProjectReconciliation; activities: OpsActivity[] }

export type ProposalItem = { id: string; title: string; description: string; details: string; quantity: number; unit: ProposalUnit; unitPrice: number; optional: boolean; total: number; code?: string }
export type ProposalSection = { id: string; title: string; note: string; order: number; subtotal: number; items: ProposalItem[] }
export type ProposalMilestone = { label: string; due: string; percent: number; amount: number }
export type ProposalVersion = { revision: number; createdAt: string; number: string; files: { docx: boolean; pdf: boolean } }

export type Proposal = {
  id: string
  number: string
  title: string
  status: ProposalStatus
  language: 'en' | 'it'
  leadId: string | null
  projectId: string | null
  inboxId: string | null
  clientCode: string
  clientName: string
  clientCompany: string
  clientEmail: string
  clientSector: string
  clientAddress: string
  clientPhone: string
  clientLogo: { mime: string; size: number } | null
  currency: Currency
  issueDate: string
  validUntil: string | null
  intro: string
  scope: string
  assumptions: string
  terms: string
  confidentiality: string
  notes: string
  items: ProposalItem[]
  sections: ProposalSection[]
  discount: { type: 'none' | 'percent' | 'amount'; value: number }
  tax: { label: string; rate: number }
  milestones: ProposalMilestone[]
  totals: { subtotal: number; discount: number; tax: number; total: number; optional: number }
  createdAt: string
  updatedAt: string
  sentAt: string | null
  acceptedAt: string | null
  rejectedAt: string | null
  expiredAt: string | null
  acceptance: { place: string; date: string | null }
  versions: ProposalVersion[]
}

export type ProposalDetail = { proposal: Proposal; lead: LeadBrief | null; inquiry: InboxSummary | null; project: { id: string; name: string; stage: ProjectStage } | null; activities: OpsActivity[] }

export type LeadRelated = {
  inbox: InboxSummary[]
  projects: { id: string; name: string; stage: ProjectStage; targetDate: string | null }[]
  proposals: ProposalSummary[]
}

// ── Admin users ─────────────────────────────────────────────────────────────

export type UserStatus = 'active' | 'invited' | 'disabled'
export type UserBrief = { id: string; displayName: string; title: string; status: UserStatus }
export type AdminUser = UserBrief & {
  email: string
  login: string
  role: 'admin'
  mfaEnabled: boolean
  usesServerAccessCode: boolean
  setupPending: boolean
  setupExpiresAt: string | null
  createdAt: string
  updatedAt: string
  lastLoginAt: string | null
}

// ── Project credentials (metadata only; secrets are revealed on request) ─────

export type CredentialType = 'hosting' | 'sftp' | 'domain' | 'email' | 'cms' | 'database' | 'github' | 'api' | 'other'
export type ProjectCredential = {
  id: string
  projectId: string
  type: CredentialType
  label: string
  username: string
  urlOrHost: string
  hasSecret: boolean
  hasNotes: boolean
  createdAt: string
  updatedAt: string
  createdBy: UserBrief | null
  updatedBy: UserBrief | null
}
export type CredentialInput = { type: CredentialType; label: string; username: string; urlOrHost: string; secret?: string; notes?: string }

// ── Fatture ─────────────────────────────────────────────────────────────────

export type InvoiceStatus = 'draft' | 'ready' | 'issued' | 'paid' | 'cancelled'
export type SdiStatus = 'not_exported' | 'xml_generated' | 'to_send' | 'sent' | 'delivered' | 'rejected' | 'undeliverable'

export type BillingParty = {
  name: string
  vatNumber: string
  taxCode: string
  address: string
  streetNumber: string
  postalCode: string
  city: string
  province: string
  country: string
  pec: string
}
export type ClientBilling = BillingParty & { recipientCode: string }
export type BillingProfile = BillingParty & {
  taxRegime: string
  email: string
  phone: string
  iban: string
  bankName: string
  showBankDetails: boolean
  transmitterId: string
  defaultPaymentTerms: string
}
export type BillingMeta = { profile: BillingProfile; missing: string[]; taxRegimes: Record<string, string>; natures: Record<string, string>; paymentModes: Record<string, string> }

export type InvoiceLine = {
  description: string
  quantity: number
  unit: string
  unitPrice: number
  discountPercent: number
  vatRate: number
  vatNature: string
  vatReference: string
  total: number
}
export type InvoiceVatGroup = { vatRate: number; vatNature: string; vatReference: string; taxable: number; vat: number }

export type Invoice = {
  id: string
  number: string | null
  year: number | null
  sequence: number | null
  type: 'TD01'
  status: InvoiceStatus
  due: 'overdue' | null
  issueDate: string
  dueDate: string | null
  projectId: string | null
  proposalId: string | null
  leadId: string | null
  supplier: BillingProfile | null
  client: ClientBilling
  lines: InvoiceLine[]
  currency: Currency
  vatSummary: InvoiceVatGroup[]
  totals: { taxable: number; vat: number; stampDuty: number; total: number }
  stampDuty: boolean
  paymentMode: string
  paymentTerms: string
  notes: string
  sdi: { transmissionStatus: SdiStatus; fileName: string | null; transmittedAt: string | null; sdiIdentifier: string; receiptType: string; receiptAt: string | null; rejectionReason: string }
  paidAt: string | null
  cancelledAt: string | null
  cancelReason: string
  createdAt: string
  updatedAt: string
  project: { id: string; name: string } | null
  proposal: { id: string; number: string; status: ProposalStatus } | null
  createdBy: UserBrief | null
  xmlProblems: string[]
  balance: InvoiceBalance
  payments: InvoicePaymentRow[]
}

export type InvoiceSummary = {
  id: string
  number: string | null
  status: InvoiceStatus
  due: 'overdue' | null
  issueDate: string
  dueDate: string | null
  clientName: string
  currency: Currency
  total: number
  projectId: string | null
  proposalId: string | null
  sdiStatus: SdiStatus
  paymentStatus: PaymentStatus | null
  received: number | null
  remaining: number | null
  paidWithoutRecord: number
  updatedAt: string
}

export type InvoicePaymentRow = { id: string; projectId: string; amount: number; currency: Currency; date: string | null; method: PaymentMethod; reference: string; recordedBy: UserBrief | null }

export type InvoiceDetail = { invoice: Invoice; billingReady: boolean; activities: OpsActivity[]; warnings?: string[] }

export type InvoiceLineInput = { description: string; quantity: number | string; unit: string; unitPrice: number | string; discountPercent: number | string; vatRate: number | string; vatNature: string; vatReference: string }
export type InvoiceInput = Partial<{
  issueDate: string
  dueDate: string | null
  currency: Currency
  client: ClientBilling
  projectId: string | null
  proposalId: string | null
  leadId: string | null
  paymentMode: string
  paymentTerms: string
  notes: string
  stampDuty: boolean
  lines: InvoiceLineInput[]
}>

/** In-app notification for the signed-in admin (reminders only update while an admin is online). */
export type AppNotification = {
  id: string
  type: 'task_assigned' | 'task_due' | 'task_overdue' | 'lead_followup'
  title: string
  body: string
  link: AgendaLink
  at: string
  read: boolean
}
export type NotificationSnapshot = { items: AppNotification[]; unread: number; total: number; now: string }

// ── Clients & global search ──────────────────────────────────────────────────

export type ClientLinkEntity = 'lead' | 'inbox' | 'project' | 'proposal' | 'invoice'

export type Client = {
  id: string
  name: string
  legalName: string
  contactName: string
  email: string
  phone: string
  sector: string
  address: string
  city: string
  country: string
  website: string
  clientCode: string
  notes: string
  createdAt: string
  updatedAt: string
}

export type ClientInput = Partial<Omit<Client, 'id' | 'createdAt' | 'updatedAt'>>

export type ClientRow = Pick<Client, 'id' | 'name' | 'contactName' | 'email' | 'phone' | 'sector' | 'clientCode' | 'updatedAt'> & { city?: string; links?: Partial<Record<ClientLinkEntity, number>>; reason?: string }

export type ClientSuggestion = { entity: ClientLinkEntity; id: string; label: string; type: string; reason: string }

export type ClientFinance = Record<string, { contracted: number; invoiced: number; paid: number; outstanding: number }>

export type ClientDetail = {
  client: Client
  related: {
    leads: { id: string; companyName: string; status: LeadStatus; city: string; nextAction: string; followUpAt: string | null; updatedAt: string }[]
    inbox: InboxSummary[]
    projects: { id: string; name: string; stage: string; priority: string; targetDate: string | null; due: string | null; value: number | null; currency: string; taskPercent: number | null; taskCount: number; completedTasks: number; updatedAt: string }[]
    proposals: ProposalSummary[]
    invoices: InvoiceSummary[]
  }
  finance: ClientFinance
  timeline: { id: string; entity: string; entityId: string; label: string | null; message: string; at: string; actor: string | null }[]
  suggestions: ClientSuggestion[]
}

export type SearchResultType = 'client' | 'lead' | 'project' | 'proposal' | 'invoice' | 'task' | 'milestone' | 'inbox'
export type SearchResult = { type: SearchResultType; id: string; parentId?: string; title: string; subtitle: string; badge?: string }
export type SearchResponse = { groups: { type: SearchResultType; items: SearchResult[] }[]; truncated: boolean; minLength: number }
