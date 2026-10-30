'use client'

import { useEffect, useMemo, useState } from 'react'
import { api } from '@/lib/admin/api'
import type { ProjectTemplateSummary } from '@/lib/admin/templates'
import { Select } from '../../ui/Listbox'

/** Optional "start from a template" choice for the new-project form. Empty value = no template. */
export default function TemplatePicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const [templates, setTemplates] = useState<ProjectTemplateSummary[]>([])
  useEffect(() => {
    let cancelled = false
    api
      .templates()
      .then(result => !cancelled && setTemplates(result.templates.filter(t => t.enabled)))
      .catch(() => {
        // The picker is optional; a project can always be created without a template.
      })
    return () => {
      cancelled = true
    }
  }, [])
  const options = useMemo(
    () => [{ value: '', label: 'No template' }, ...templates.map(t => ({ value: t.id, label: t.name, hint: `${t.milestoneCount} milestones · ${t.taskCount} tasks` }))],
    [templates]
  )
  if (!templates.length) return null
  return (
    <div className="mb-4">
      <span className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">Start from a template</span>
      <Select label="Project template" value={value} onChange={onChange} options={options} />
      <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">Adds its milestones and tasks to the new project; dates count from the start date (or today).</p>
    </div>
  )
}
