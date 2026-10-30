'use client'

import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, Flag, ListChecks } from 'lucide-react'
import { api, ApiError } from '@/lib/admin/api'
import { formatDay } from '@/lib/admin/format'
import type { ProjectTemplateSummary, TemplatePreview } from '@/lib/admin/templates'
import type { ProjectDetail } from '@/lib/admin/types'
import { Button } from '../../ui/Button'
import { Skeleton } from '../../ui/Controls'
import { TextField } from '../../ui/Inputs'
import { Select } from '../../ui/Listbox'
import { Modal } from '../../ui/Overlay'
import { useToast } from '../../ui/Toast'
import { divide } from '../../ui/styles'

/**
 * Adds a template's milestones and tasks to an existing project. Nothing changes until the user confirms
 * the preview; a template that already ran on the project needs an extra explicit confirmation.
 */
export default function ApplyTemplateDialog({ open, projectId, startDate, onClose, onApplied }: { open: boolean; projectId: string; startDate: string | null; onClose: () => void; onApplied: (detail: ProjectDetail) => void }) {
  const toast = useToast()
  const [templates, setTemplates] = useState<ProjectTemplateSummary[] | null>(null)
  const [templateId, setTemplateId] = useState('')
  const [baseDate, setBaseDate] = useState(startDate ?? '')
  const [preview, setPreview] = useState<TemplatePreview | null>(null)
  const [loading, setLoading] = useState(false)
  const [again, setAgain] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    let cancelled = false
    api
      .templates()
      .then(result => !cancelled && setTemplates(result.templates.filter(t => t.enabled)))
      .catch(err => !cancelled && setError(err.message))
    return () => {
      cancelled = true
    }
  }, [open])

  useEffect(() => {
    if (!open || !templateId) return
    let cancelled = false
    api
      .templatePreview(templateId, projectId, /^\d{4}-\d{2}-\d{2}$/.test(baseDate) ? baseDate : undefined)
      .then(result => {
        if (cancelled) return
        setPreview(result)
        setError(null)
      })
      .catch(err => !cancelled && setError(err.message))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [open, templateId, projectId, baseDate])

  const options = useMemo(() => (templates ?? []).map(t => ({ value: t.id, label: t.name, hint: `${t.milestoneCount} milestones · ${t.taskCount} tasks` })), [templates])
  const duplicate = !!preview?.alreadyApplied.length
  const canApply = !!preview && !loading && (!duplicate || again)

  const submit = async () => {
    if (!preview) return
    setBusy(true)
    setError(null)
    try {
      const detail = await api.applyProjectTemplate(projectId, preview.template.id, { baseDate: preview.baseDate, confirmDuplicate: again })
      toast.success('Template added', `${preview.milestones.length} milestones, ${preview.tasks.length} tasks`)
      onApplied(detail)
      onClose()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : (err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title="Apply a template"
      description="Adds milestones and tasks to this project. Existing milestones and tasks are not changed or removed."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submit} loading={busy} disabled={!canApply}>
            {preview ? `Add ${preview.milestones.length} milestones and ${preview.tasks.length} tasks` : 'Add to project'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {templates && !templates.length ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">No templates are enabled. Create or enable one in Settings → Templates.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_11rem]">
            <div>
              <span className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">Template</span>
              <Select
                label="Template"
                value={templateId}
                onChange={id => {
                  setTemplateId(id)
                  setPreview(null)
                  setAgain(false)
                  setLoading(true)
                }}
                options={options}
                placeholder={templates ? 'Choose a template' : 'Loading…'}
              />
            </div>
            <TextField label="Dates count from" type="date" value={baseDate} onChange={event => setBaseDate(event.target.value)} hint={startDate ? undefined : 'Empty = today'} />
          </div>
        )}

        {loading && <Skeleton className="h-32" />}

        {preview && !loading && (
          <>
            {duplicate && (
              <div role="alert" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-200">
                <p className="flex items-center gap-2 font-medium">
                  <AlertTriangle aria-hidden="true" className="h-4 w-4" /> This template was already applied here
                </p>
                <p className="mt-1 text-xs">
                  {preview.alreadyApplied.map(run => `${formatDay(run.appliedAt.slice(0, 10))}${run.actorName ? ` by ${run.actorName}` : ''}`).join(', ')}. Adding it again creates a second copy of every milestone and task.
                </p>
                <label className="mt-2 flex cursor-pointer items-center gap-2 text-xs font-medium">
                  <input type="checkbox" checked={again} onChange={event => setAgain(event.target.checked)} className="accent-[var(--brand-blue)]" />
                  Add it again anyway
                </label>
              </div>
            )}
            <div aria-live="polite" className="rounded-lg border border-slate-200 dark:border-white/10">
              <p className="border-b border-slate-100 px-3 py-2 text-xs text-slate-500 dark:border-white/[0.06] dark:text-slate-400">
                Will add {preview.milestones.length} milestones and {preview.tasks.length} tasks
                {preview.existing ? ` to a project with ${preview.existing.milestones} milestones and ${preview.existing.tasks} tasks` : ''}.
              </p>
              <ul className={`max-h-64 overflow-y-auto ${divide}`}>
                {preview.milestones.map((m, i) => (
                  <li key={`m${i}`} className="flex items-center gap-2 px-3 py-1.5 text-sm">
                    <Flag aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-violet-500" />
                    <span className="min-w-0 flex-1 truncate font-medium text-slate-900 dark:text-white">{m.title}</span>
                    <span className="shrink-0 text-xs tabular-nums text-slate-400">{m.dueDate ? formatDay(m.dueDate) : 'No date'}</span>
                  </li>
                ))}
                {preview.tasks.map((t, i) => (
                  <li key={`t${i}`} className="flex items-center gap-2 px-3 py-1.5 text-sm">
                    <ListChecks aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    <span className="min-w-0 flex-1 truncate text-slate-700 dark:text-slate-200">
                      {t.title}
                      {t.milestoneTitle && <span className="text-slate-400"> · {t.milestoneTitle}</span>}
                    </span>
                    <span className="shrink-0 text-xs tabular-nums text-slate-400">{t.dueDate ? formatDay(t.dueDate) : 'No date'}</span>
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}

        {error && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-400/10 dark:text-red-300">
            {error}
          </p>
        )}
      </div>
    </Modal>
  )
}
