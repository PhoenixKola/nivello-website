import type { LeadPriority, ProposalUnit } from './types'

/** Reusable project templates and the Preventivo service catalog (private templates.json document). */
export type TemplateMilestone = { key: string; title: string; description: string; dueOffsetDays: number | null }
export type TemplateTask = { title: string; description: string; priority: LeadPriority; dueOffsetDays: number | null; milestoneKey: string | null }

export type ProjectTemplateSummary = {
  id: string
  name: string
  description: string
  enabled: boolean
  builtin: boolean
  milestoneCount: number
  taskCount: number
  updatedAt: string
}
export type ProjectTemplate = ProjectTemplateSummary & { milestones: TemplateMilestone[]; tasks: TemplateTask[] }
export type ProjectTemplateInput = { name?: string; description?: string; enabled?: boolean; milestones?: TemplateMilestone[]; tasks?: TemplateTask[] }

export type CatalogService = {
  id: string
  title: string
  description: string
  unit: ProposalUnit
  quantity: number
  /** Cents, or null when the service has no default price. */
  unitPrice: number | null
  currency: string | null
  category: string
  enabled: boolean
  updatedAt: string
}
export type CatalogServiceInput = { title: string; description?: string; unit: ProposalUnit; quantity?: number | string; unitPrice?: number | string | null; currency?: string | null; category?: string; enabled?: boolean }

export type TemplatesOverview = { templates: ProjectTemplateSummary[]; services: CatalogService[]; categories: string[] }

export type TemplatePreview = {
  template: ProjectTemplateSummary
  baseDate: string
  milestones: { title: string; description: string; dueDate: string | null }[]
  tasks: { title: string; description: string; priority: LeadPriority; dueDate: string | null; milestoneTitle: string | null }[]
  existing: { milestones: number; tasks: number } | null
  alreadyApplied: AppliedTemplateRun[]
}

export type AppliedTemplateRun = { runId: string; templateId: string; templateName: string; appliedAt: string; baseDate: string; milestones: number; tasks: number; actorName?: string }
