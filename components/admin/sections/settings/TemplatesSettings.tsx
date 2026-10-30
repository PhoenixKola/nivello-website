'use client'

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { ArrowDown, ArrowUp, Copy, MoreHorizontal, Pencil, Plus, Power, Trash2, X } from 'lucide-react'
import { api } from '@/lib/admin/api'
import { CURRENCIES, PRIORITIES, PROPOSAL_UNITS } from '@/lib/admin/constants'
import { formatMoney } from '@/lib/admin/format'
import type { CatalogService, ProjectTemplate, ProjectTemplateSummary, TemplatesOverview } from '@/lib/admin/templates'
import type { LeadPriority, ProposalUnit } from '@/lib/admin/types'
import { Badge } from '../../ui/Badge'
import { Button, IconButton } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { EmptyState, Skeleton } from '../../ui/Controls'
import { SearchInput, TextArea, TextField } from '../../ui/Inputs'
import { FormSection } from '../../ui/Layout'
import { Menu, Select } from '../../ui/Listbox'
import { ConfirmDialog, Modal } from '../../ui/Overlay'
import { useToast } from '../../ui/Toast'
import { cx, divide, fieldBase } from '../../ui/styles'

type MilestoneDraft = { key: string; title: string; description: string; offset: string }
type TaskDraft = { id: number; title: string; description: string; priority: LeadPriority; offset: string; milestoneKey: string }
type TemplateDraft = { name: string; description: string; milestones: MilestoneDraft[]; tasks: TaskDraft[] }

let counter = 0
const nextKey = () => `m${Date.now().toString(36)}${(counter++).toString(36)}`.slice(0, 24)
const offsetText = (n: number | null) => (n === null ? '' : String(n))
const parseOffset = (text: string) => (text.trim() === '' ? null : Number(text))

function toDraft(template?: ProjectTemplate): TemplateDraft {
  if (!template) return { name: '', description: '', milestones: [], tasks: [] }
  return {
    name: template.name,
    description: template.description,
    milestones: template.milestones.map(m => ({ key: m.key, title: m.title, description: m.description, offset: offsetText(m.dueOffsetDays) })),
    tasks: template.tasks.map(t => ({ id: counter++, title: t.title, description: t.description, priority: t.priority, offset: offsetText(t.dueOffsetDays), milestoneKey: t.milestoneKey ?? '' }))
  }
}

function moved<T>(list: T[], index: number, delta: number) {
  const target = index + delta
  if (target < 0 || target >= list.length) return list
  const copy = [...list]
  ;[copy[index], copy[target]] = [copy[target], copy[index]]
  return copy
}

const smallField = cx(fieldBase, 'h-9')
const iconBtn = 'h-8 w-8'

function OffsetInput({ value, onChange, label }: { value: string; onChange: (value: string) => void; label: string }) {
  return (
    <input
      aria-label={label}
      inputMode="numeric"
      placeholder="Days"
      value={value}
      onChange={event => onChange(event.target.value.replace(/[^\d-]/g, '').slice(0, 5))}
      className={cx(smallField, 'text-right tabular-nums')}
    />
  )
}

function TemplateEditor({ templateId, onClose, onSaved }: { templateId: string | 'new'; onClose: () => void; onSaved: (overview: TemplatesOverview) => void }) {
  const toast = useToast()
  const [draft, setDraft] = useState<TemplateDraft | null>(templateId === 'new' ? toDraft() : null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (templateId === 'new') return
    let cancelled = false
    api
      .template(templateId)
      .then(result => !cancelled && setDraft(toDraft(result.template)))
      .catch(err => !cancelled && setError(err.message))
    return () => {
      cancelled = true
    }
  }, [templateId])

  const set = (changes: Partial<TemplateDraft>) => setDraft(current => (current ? { ...current, ...changes } : current))
  const setMilestone = (key: string, changes: Partial<MilestoneDraft>) => draft && set({ milestones: draft.milestones.map(m => (m.key === key ? { ...m, ...changes } : m)) })
  const setTask = (id: number, changes: Partial<TaskDraft>) => draft && set({ tasks: draft.tasks.map(t => (t.id === id ? { ...t, ...changes } : t)) })
  const removeMilestone = (key: string) => draft && set({ milestones: draft.milestones.filter(m => m.key !== key), tasks: draft.tasks.map(t => (t.milestoneKey === key ? { ...t, milestoneKey: '' } : t)) })

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!draft) return
    setBusy(true)
    setError(null)
    try {
      const payload = {
        name: draft.name,
        description: draft.description,
        milestones: draft.milestones.map(m => ({ key: m.key, title: m.title, description: m.description, dueOffsetDays: parseOffset(m.offset) })),
        tasks: draft.tasks.map(t => ({ title: t.title, description: t.description, priority: t.priority, dueOffsetDays: parseOffset(t.offset), milestoneKey: t.milestoneKey || null }))
      }
      const result = templateId === 'new' ? await api.createTemplate(payload) : await api.updateTemplate(templateId, payload)
      toast.success(templateId === 'new' ? 'Template created' : 'Template saved', result.template.name)
      onSaved(result)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const milestoneOptions = draft ? [{ value: '', label: 'No milestone' }, ...draft.milestones.map((m, i) => ({ value: m.key, label: m.title.trim() || `Milestone ${i + 1}` }))] : []

  return (
    <Modal
      open
      onClose={onClose}
      size="xl"
      title={templateId === 'new' ? 'New project template' : 'Edit project template'}
      description="Milestones and tasks are copied into a project when you apply this template. Changing it later never alters existing projects."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form="template-editor" loading={busy} disabled={!draft}>
            Save template
          </Button>
        </>
      }
    >
      {!draft ? (
        error ? (
          <p role="alert" className="text-sm text-red-600 dark:text-red-300">
            {error}
          </p>
        ) : (
          <Skeleton className="h-48" />
        )
      ) : (
        <form id="template-editor" onSubmit={submit} noValidate className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField label="Name" value={draft.name} maxLength={80} onChange={event => set({ name: event.target.value })} />
            <TextField label="Description" value={draft.description} maxLength={500} onChange={event => set({ description: event.target.value })} />
          </div>

          <section aria-label="Milestones">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Milestones</h3>
              <Button size="sm" variant="secondary" icon={<Plus className="h-3.5 w-3.5" />} disabled={draft.milestones.length >= 30} onClick={() => set({ milestones: [...draft.milestones, { key: nextKey(), title: '', description: '', offset: '' }] })}>
                Add milestone
              </Button>
            </div>
            {!draft.milestones.length ? (
              <p className="rounded-lg border border-dashed border-slate-300 px-3 py-4 text-center text-xs text-slate-500 dark:border-white/10 dark:text-slate-400">No milestones. Tasks can still be added below.</p>
            ) : (
              <ol className={cx('rounded-lg border border-slate-200 dark:border-white/10', divide)}>
                {draft.milestones.map((m, index) => (
                  <li key={m.key} className="flex flex-wrap items-center gap-2 p-2">
                    <span className="w-5 text-center font-mono text-[11px] text-slate-400">{index + 1}</span>
                    <input aria-label={`Milestone ${index + 1} title`} value={m.title} maxLength={160} placeholder="Milestone title" onChange={event => setMilestone(m.key, { title: event.target.value })} className={cx(smallField, 'min-w-0 flex-1 basis-48')} />
                    <div className="w-24">
                      <OffsetInput label={`Milestone ${index + 1} due offset (days from start)`} value={m.offset} onChange={offset => setMilestone(m.key, { offset })} />
                    </div>
                    <div className="flex">
                      <IconButton size="sm" label={`Move milestone ${index + 1} up`} disabled={index === 0} onClick={() => set({ milestones: moved(draft.milestones, index, -1) })} className={iconBtn}>
                        <ArrowUp className="h-3.5 w-3.5" />
                      </IconButton>
                      <IconButton size="sm" label={`Move milestone ${index + 1} down`} disabled={index === draft.milestones.length - 1} onClick={() => set({ milestones: moved(draft.milestones, index, 1) })} className={iconBtn}>
                        <ArrowDown className="h-3.5 w-3.5" />
                      </IconButton>
                      <IconButton size="sm" label={`Remove milestone ${index + 1}`} onClick={() => removeMilestone(m.key)} className={iconBtn}>
                        <X className="h-3.5 w-3.5" />
                      </IconButton>
                    </div>
                  </li>
                ))}
              </ol>
            )}
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">Due offset = days after the project start date (or the date you choose when applying). Leave empty for no due date.</p>
          </section>

          <section aria-label="Tasks">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Tasks</h3>
              <Button size="sm" variant="secondary" icon={<Plus className="h-3.5 w-3.5" />} disabled={draft.tasks.length >= 200} onClick={() => set({ tasks: [...draft.tasks, { id: counter++, title: '', description: '', priority: 'normal', offset: '', milestoneKey: '' }] })}>
                Add task
              </Button>
            </div>
            {!draft.tasks.length ? (
              <p className="rounded-lg border border-dashed border-slate-300 px-3 py-4 text-center text-xs text-slate-500 dark:border-white/10 dark:text-slate-400">No tasks yet.</p>
            ) : (
              <ol className={cx('rounded-lg border border-slate-200 dark:border-white/10', divide)}>
                {draft.tasks.map((t, index) => (
                  <li key={t.id} className="space-y-2 p-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="w-5 text-center font-mono text-[11px] text-slate-400">{index + 1}</span>
                      <input aria-label={`Task ${index + 1} title`} value={t.title} maxLength={200} placeholder="Task title" onChange={event => setTask(t.id, { title: event.target.value })} className={cx(smallField, 'min-w-0 flex-1 basis-48')} />
                      <div className="flex">
                        <IconButton size="sm" label={`Move task ${index + 1} up`} disabled={index === 0} onClick={() => set({ tasks: moved(draft.tasks, index, -1) })} className={iconBtn}>
                          <ArrowUp className="h-3.5 w-3.5" />
                        </IconButton>
                        <IconButton size="sm" label={`Move task ${index + 1} down`} disabled={index === draft.tasks.length - 1} onClick={() => set({ tasks: moved(draft.tasks, index, 1) })} className={iconBtn}>
                          <ArrowDown className="h-3.5 w-3.5" />
                        </IconButton>
                        <IconButton size="sm" label={`Remove task ${index + 1}`} onClick={() => set({ tasks: draft.tasks.filter(x => x.id !== t.id) })} className={iconBtn}>
                          <X className="h-3.5 w-3.5" />
                        </IconButton>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2 pl-7 sm:grid-cols-[minmax(0,1fr)_8rem_6rem]">
                      <Select size="sm" label={`Task ${index + 1} milestone`} value={t.milestoneKey} onChange={milestoneKey => setTask(t.id, { milestoneKey })} options={milestoneOptions} className="col-span-2 sm:col-span-1" />
                      <Select size="sm" label={`Task ${index + 1} priority`} value={t.priority} onChange={priority => setTask(t.id, { priority })} options={PRIORITIES} />
                      <OffsetInput label={`Task ${index + 1} due offset (days from start)`} value={t.offset} onChange={offset => setTask(t.id, { offset })} />
                    </div>
                    <div className="pl-7">
                      <textarea aria-label={`Task ${index + 1} instructions`} value={t.description} rows={1} maxLength={4000} placeholder="Instructions (optional)" onChange={event => setTask(t.id, { description: event.target.value })} className={cx(fieldBase, 'resize-y py-2 text-sm')} />
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>

          {error && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-400/10 dark:text-red-300">
              {error}
            </p>
          )}
        </form>
      )}
    </Modal>
  )
}

type ServiceDraft = { title: string; description: string; category: string; unit: ProposalUnit; quantity: string; price: string; currency: string }

function ServiceEditor({ service, categories, onClose, onSaved }: { service: CatalogService | 'new'; categories: string[]; onClose: () => void; onSaved: (overview: TemplatesOverview) => void }) {
  const toast = useToast()
  const [draft, setDraft] = useState<ServiceDraft>(
    service === 'new'
      ? { title: '', description: '', category: '', unit: 'fixed', quantity: '1', price: '', currency: 'EUR' }
      : { title: service.title, description: service.description, category: service.category, unit: service.unit, quantity: String(service.quantity), price: service.unitPrice === null ? '' : (service.unitPrice / 100).toFixed(2), currency: service.currency ?? 'EUR' }
  )
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const set = (changes: Partial<ServiceDraft>) => setDraft(current => ({ ...current, ...changes }))

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const payload = { title: draft.title, description: draft.description, category: draft.category, unit: draft.unit, quantity: draft.unit === 'fixed' ? 1 : draft.quantity || 1, unitPrice: draft.price.trim() === '' ? null : draft.price.replace(',', '.'), currency: draft.price.trim() === '' ? null : draft.currency }
      const result = service === 'new' ? await api.createService(payload) : await api.updateService(service.id, payload)
      toast.success(service === 'new' ? 'Service added' : 'Service saved', result.service.title)
      onSaved(result)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={service === 'new' ? 'New service' : 'Edit service'}
      description="Copied into a Preventivo line when you pick it. Saved and sent Preventivi are never changed by catalog edits."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form="service-editor" loading={busy}>
            Save service
          </Button>
        </>
      }
    >
      <form id="service-editor" onSubmit={submit} noValidate className="grid gap-3 sm:grid-cols-2">
        <TextField wrapperClassName="sm:col-span-2" label="Title" value={draft.title} maxLength={300} onChange={event => set({ title: event.target.value })} />
        <TextArea label="Description" value={draft.description} maxLength={1600} rows={3} onChange={event => set({ description: event.target.value })} />
        <div className="space-y-3">
          <TextField label="Category" list="service-categories" value={draft.category} maxLength={60} onChange={event => set({ category: event.target.value })} />
          <datalist id="service-categories">
            {categories.map(category => (
              <option key={category} value={category} />
            ))}
          </datalist>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <span className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">Default unit</span>
              <Select label="Default unit" value={draft.unit} onChange={unit => set({ unit, quantity: unit === 'fixed' ? '1' : draft.quantity })} options={PROPOSAL_UNITS} />
            </div>
            <TextField label="Default quantity" inputMode="decimal" value={draft.unit === 'fixed' ? '1' : draft.quantity} disabled={draft.unit === 'fixed'} onChange={event => set({ quantity: event.target.value })} />
          </div>
        </div>
        <TextField label="Default price (optional)" inputMode="decimal" placeholder="e.g. 1200.00" value={draft.price} onChange={event => set({ price: event.target.value })} />
        <div>
          <span className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">Currency</span>
          <Select label="Currency" value={draft.currency} onChange={currency => set({ currency })} options={CURRENCIES.map(c => ({ value: c, label: c }))} disabled={draft.price.trim() === ''} />
        </div>
        {error && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 sm:col-span-2 dark:bg-red-400/10 dark:text-red-300">
            {error}
          </p>
        )}
      </form>
    </Modal>
  )
}

function RowMenu({ label, items }: { label: string; items: { label: string; icon: React.ReactNode; onSelect: () => void; danger?: boolean }[] }) {
  return (
    <Menu
      label={label}
      items={items}
      trigger={({ ref, open, toggle, onKeyDown, menuId }) => (
        <IconButton ref={ref} label={label} aria-haspopup="menu" aria-expanded={open} aria-controls={open ? menuId : undefined} onClick={toggle} onKeyDown={onKeyDown}>
          <MoreHorizontal className="h-4 w-4" />
        </IconButton>
      )}
    />
  )
}

/** Settings → Templates: reusable project templates and the Preventivo service catalog. */
export default function TemplatesSettings() {
  const toast = useToast()
  const [overview, setOverview] = useState<TemplatesOverview | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [editingTemplate, setEditingTemplate] = useState<string | 'new' | null>(null)
  const [editingService, setEditingService] = useState<CatalogService | 'new' | null>(null)
  const [confirm, setConfirm] = useState<{ kind: 'template'; item: ProjectTemplateSummary } | { kind: 'service'; item: CatalogService } | null>(null)
  const [query, setQuery] = useState('')

  useEffect(() => {
    let cancelled = false
    api
      .templates()
      .then(result => !cancelled && setOverview(result))
      .catch(err => !cancelled && setError(err.message))
    return () => {
      cancelled = true
    }
  }, [])

  const run = useCallback(
    async (work: () => Promise<TemplatesOverview>, message: string) => {
      try {
        setOverview(await work())
        toast.success(message)
      } catch (err) {
        toast.error('Could not update', (err as Error).message)
      }
    },
    [toast]
  )

  const services = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (overview?.services ?? []).filter(s => !q || `${s.title} ${s.description} ${s.category}`.toLowerCase().includes(q))
  }, [overview, query])

  if (error && !overview) return <Card><EmptyState title="Templates unavailable" description={error} /></Card>
  if (!overview) return <Skeleton className="h-64" />

  return (
    <div>
      <FormSection
        title="Project templates"
        description="Ordered milestones and tasks you can add to a new project, or to an existing one after a preview and confirmation. Starter examples are ordinary templates: edit or delete them."
        actions={
          <Button variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => setEditingTemplate('new')}>
            New template
          </Button>
        }
      >
        <Card>
          {!overview.templates.length ? (
            <EmptyState title="No templates" description="Create one to start new projects with a ready-made plan." />
          ) : (
            <ul className={divide}>
              {overview.templates.map(template => (
                <li key={template.id} className={cx('flex items-center gap-3 px-4 py-3', !template.enabled && 'opacity-60')}>
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-slate-900 dark:text-white">
                      {template.name}
                      {template.builtin && <Badge tone="slate">Starter</Badge>}
                      {!template.enabled && <Badge tone="amber">Disabled</Badge>}
                    </p>
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                      {template.milestoneCount} milestones · {template.taskCount} tasks{template.description ? ` · ${template.description}` : ''}
                    </p>
                  </div>
                  <Button size="sm" variant="secondary" icon={<Pencil className="h-3.5 w-3.5" />} onClick={() => setEditingTemplate(template.id)}>
                    Edit<span className="sr-only"> {template.name}</span>
                  </Button>
                  <RowMenu
                    label={`More actions for ${template.name}`}
                    items={[
                      { label: 'Duplicate', icon: <Copy className="h-4 w-4" />, onSelect: () => run(() => api.duplicateTemplate(template.id), 'Template duplicated') },
                      { label: template.enabled ? 'Disable' : 'Enable', icon: <Power className="h-4 w-4" />, onSelect: () => run(() => api.updateTemplate(template.id, { enabled: !template.enabled }), template.enabled ? 'Template disabled' : 'Template enabled') },
                      { label: 'Delete', icon: <Trash2 className="h-4 w-4" />, danger: true, onSelect: () => setConfirm({ kind: 'template', item: template }) }
                    ]}
                  />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </FormSection>

      <FormSection
        title="Service catalog"
        description="Reusable Preventivo lines. Picking one in the editor copies its values into a normal line you can change, so the saved document never depends on the catalog."
        actions={
          <Button variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => setEditingService('new')}>
            New service
          </Button>
        }
      >
        <Card>
          {overview.services.length > 6 && (
            <div className="border-b border-slate-100 p-3 dark:border-white/[0.06]">
              <SearchInput value={query} onChange={setQuery} placeholder="Search services" label="Search services" />
            </div>
          )}
          {!services.length ? (
            <EmptyState title={overview.services.length ? 'No matching services' : 'No services yet'} description={overview.services.length ? undefined : 'Add the services you quote most often.'} />
          ) : (
            <ul className={divide}>
              {services.map(service => (
                <li key={service.id} className={cx('flex items-center gap-3 px-4 py-3', !service.enabled && 'opacity-60')}>
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-slate-900 dark:text-white">
                      {service.title}
                      {service.category && <Badge tone="blue">{service.category}</Badge>}
                      {!service.enabled && <Badge tone="amber">Disabled</Badge>}
                    </p>
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">{service.description || 'No description'}</p>
                  </div>
                  <span className="hidden shrink-0 text-right text-sm tabular-nums text-slate-700 sm:block dark:text-slate-200">
                    {service.unitPrice === null ? <span className="text-slate-400">No price</span> : formatMoney(service.unitPrice, service.currency ?? 'EUR')}
                    <span className="block text-[11px] text-slate-400">{service.unit === 'fixed' ? 'fixed' : `${service.quantity} × ${service.unit}`}</span>
                  </span>
                  <Button size="sm" variant="secondary" icon={<Pencil className="h-3.5 w-3.5" />} onClick={() => setEditingService(service)}>
                    Edit<span className="sr-only"> {service.title}</span>
                  </Button>
                  <RowMenu
                    label={`More actions for ${service.title}`}
                    items={[
                      { label: service.enabled ? 'Disable' : 'Enable', icon: <Power className="h-4 w-4" />, onSelect: () => run(() => api.updateService(service.id, { enabled: !service.enabled }), service.enabled ? 'Service disabled' : 'Service enabled') },
                      { label: 'Delete', icon: <Trash2 className="h-4 w-4" />, danger: true, onSelect: () => setConfirm({ kind: 'service', item: service }) }
                    ]}
                  />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </FormSection>

      {editingTemplate && (
        <TemplateEditor
          templateId={editingTemplate}
          onClose={() => setEditingTemplate(null)}
          onSaved={result => {
            setOverview(result)
            setEditingTemplate(null)
          }}
        />
      )}
      {editingService && (
        <ServiceEditor
          service={editingService}
          categories={overview.categories}
          onClose={() => setEditingService(null)}
          onSaved={result => {
            setOverview(result)
            setEditingService(null)
          }}
        />
      )}
      <ConfirmDialog
        open={!!confirm}
        onClose={() => setConfirm(null)}
        danger
        title={confirm?.kind === 'template' ? 'Delete this template?' : 'Delete this service?'}
        description={confirm?.kind === 'template' ? `“${confirm.item.name}” will be removed from the library. Projects that already used it keep their milestones and tasks.` : confirm ? `“${confirm.item.title}” will be removed from the catalog. Saved Preventivi keep their lines.` : undefined}
        confirmLabel="Delete"
        onConfirm={async () => {
          if (!confirm) return
          const target = confirm
          setConfirm(null)
          await run(() => (target.kind === 'template' ? api.deleteTemplate(target.item.id) : api.deleteService(target.item.id)), target.kind === 'template' ? 'Template deleted' : 'Service deleted')
        }}
      />
    </div>
  )
}
