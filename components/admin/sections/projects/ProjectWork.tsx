'use client'

import { useMemo, useState, type FormEvent } from 'react'
import { ArrowDown, ArrowUp, Check, CircleAlert, Flag, ListTodo, Plus, Trash2 } from 'lucide-react'
import { api } from '@/lib/admin/api'
import { formatDay } from '@/lib/admin/format'
import type { ProjectDetail, ProjectMilestone, ProjectMilestoneStatus, ProjectTask, ProjectTaskPriority, ProjectTaskStatus } from '@/lib/admin/types'
import { Badge } from '../../ui/Badge'
import { Button } from '../../ui/Button'
import { EmptyState, Progress } from '../../ui/Controls'
import { TextArea, TextField } from '../../ui/Inputs'
import { Block } from '../../ui/Layout'
import { Select } from '../../ui/Listbox'
import { ConfirmDialog, Modal } from '../../ui/Overlay'
import { useToast } from '../../ui/Toast'
import { cx, divide, focusRing } from '../../ui/styles'
import UserAvatar from '../../ui/UserAvatar'
import { useAdmin } from '../../AdminContext'

const TASK_STATUSES: { value: ProjectTaskStatus; label: string }[] = [
  { value: 'todo', label: 'To do' }, { value: 'in_progress', label: 'In progress' }, { value: 'blocked', label: 'Blocked' }, { value: 'done', label: 'Done' }
]
const MILESTONE_STATUSES: { value: ProjectMilestoneStatus; label: string }[] = [
  { value: 'not_started', label: 'Not started' }, { value: 'in_progress', label: 'In progress' }, { value: 'blocked', label: 'Blocked' }, { value: 'completed', label: 'Completed' }
]
const PRIORITIES: { value: ProjectTaskPriority; label: string }[] = [
  { value: 'low', label: 'Low' }, { value: 'normal', label: 'Normal' }, { value: 'high', label: 'High' }, { value: 'urgent', label: 'Urgent' }
]
const MILESTONE_DOT: Record<ProjectMilestoneStatus, string> = {
  not_started: 'border-slate-300 bg-white dark:border-white/25 dark:bg-[#0b0e15]',
  in_progress: 'border-[var(--brand-blue)] bg-[var(--brand-blue)]/20 dark:border-[var(--brand-gold)] dark:bg-[var(--brand-gold)]/20',
  blocked: 'border-red-500 bg-red-500/20',
  completed: 'border-emerald-500 bg-emerald-500'
}

type TaskDraft = Pick<ProjectTask, 'title' | 'description' | 'status' | 'priority' | 'dueDate' | 'assigneeUserId' | 'milestoneId'>
type MilestoneDraft = Pick<ProjectMilestone, 'title' | 'description' | 'status' | 'dueDate'>
const blankTask = (assigneeUserId: string | null = null): TaskDraft => ({ title: '', description: '', status: 'todo', priority: 'normal', dueDate: null, assigneeUserId, milestoneId: null })
const blankMilestone = (): MilestoneDraft => ({ title: '', description: '', status: 'not_started', dueDate: null })

/** One-line progress readout above the Tasks and Milestones lists. */
function ProgressSummary({ detail }: { detail: ProjectDetail }) {
  const p = detail.project.progress
  const next = p.nextTask?.dueDate ?? p.nextMilestone?.dueDate ?? null
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-slate-100 px-5 py-3 dark:border-white/[0.06]">
      <div className="min-w-[12rem] flex-1">
        <p className="mb-1.5 text-sm text-slate-700 dark:text-slate-200">{p.hasTasks ? `${p.completedTasks} of ${p.taskCount} tasks complete` : 'Add tasks to start measuring delivery progress.'}</p>
        <Progress value={p.completedTasks} max={p.taskCount || 1} label="Task completion" tone={p.overdueTasks ? 'amber' : 'brand'} />
      </div>
      <dl className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
        <div>
          <dt className="inline">Milestones </dt>
          <dd className="inline font-semibold tabular-nums text-slate-800 dark:text-slate-100">{p.milestoneCount ? `${p.milestonePercent}%` : '—'}</dd>
        </div>
        <div>
          <dt className="inline">Overdue </dt>
          <dd className={cx('inline font-semibold tabular-nums', p.overdueTasks ? 'text-orange-600 dark:text-orange-300' : 'text-slate-800 dark:text-slate-100')}>{p.overdueTasks}</dd>
        </div>
        <div>
          <dt className="inline">Next due </dt>
          <dd className="inline font-semibold tabular-nums text-slate-800 dark:text-slate-100">{next ? formatDay(next) : '—'}</dd>
        </div>
      </dl>
    </div>
  )
}

export function ProjectTasks({ detail, onChange }: { detail: ProjectDetail; onChange: (detail: ProjectDetail) => void }) {
  const toast = useToast()
  const { me, people } = useAdmin()
  const [status, setStatus] = useState<ProjectTaskStatus | 'all' | 'open' | 'overdue' | 'completed'>('all')
  const [milestone, setMilestone] = useState('all')
  const [assignee, setAssignee] = useState<string>('all')
  const [editing, setEditing] = useState<ProjectTask | 'new' | null>(null)
  const [draft, setDraft] = useState<TaskDraft>(blankTask)
  const [deleting, setDeleting] = useState<ProjectTask | null>(null)
  const [busy, setBusy] = useState(false)
  const items = useMemo(() => detail.project.tasks.filter(task => {
    const statusMatch = status === 'all' || (status === 'open' && task.status !== 'done') || (status === 'overdue' && task.overdue) || (status === 'completed' && task.status === 'done') || task.status === status
    const assigneeMatch = assignee === 'all' || (assignee === 'me' && task.assigneeUserId === me.id) || (assignee === 'none' && !task.assigneeUserId) || task.assigneeUserId === assignee
    return statusMatch && assigneeMatch && (milestone === 'all' || task.milestoneId === milestone)
  }), [detail.project.tasks, status, milestone, assignee, me.id])
  const milestoneTitle = (id: string | null) => detail.project.milestones.find(m => m.id === id)?.title
  // Disabled users stay visible on their old tasks but cannot receive new assignments.
  const assigneeOptions = (current: string | null) => [
    { value: '', label: 'Unassigned' },
    ...people.filter(u => u.status === 'active' || u.id === current).map(u => ({ value: u.id, label: u.status === 'active' ? `${u.displayName}${u.id === me.id ? ' (you)' : ''}` : `${u.displayName} (disabled)` }))
  ]
  const open = (task?: ProjectTask) => { setEditing(task ?? 'new'); setDraft(task ? { title: task.title, description: task.description, status: task.status, priority: task.priority, dueDate: task.dueDate, assigneeUserId: task.assigneeUserId, milestoneId: task.milestoneId } : blankTask()) }
  const save = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true)
    try {
      const next = editing === 'new' ? await api.createProjectTask(detail.project.id, draft) : await api.updateProjectTask(detail.project.id, editing!.id, draft)
      onChange(next); setEditing(null); toast.success(editing === 'new' ? 'Task added' : 'Task updated')
    } catch (error) { toast.error('Task not saved', (error as Error).message) } finally { setBusy(false) }
  }
  const quickStatus = async (task: ProjectTask, nextStatus: ProjectTaskStatus) => {
    try { onChange(await api.updateProjectTask(detail.project.id, task.id, { status: nextStatus })); toast.success(nextStatus === 'done' ? 'Task completed' : 'Task updated') } catch (error) { toast.error('Task not updated', (error as Error).message) }
  }
  return (
    <div>
      <Block title="Tasks" description="Plan the next actions, owners and deadlines." actions={<Button size="sm" variant="primary" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => open()}>Add task</Button>}>
        <ProgressSummary detail={detail} />
        <div className="grid grid-cols-1 gap-2 border-b border-slate-100 px-5 py-3 sm:grid-cols-3 dark:border-white/[0.06]">
          <Select label="Task status filter" value={status} onChange={setStatus} options={[{ value: 'all', label: 'All tasks' }, { value: 'open', label: 'Open' }, { value: 'overdue', label: 'Overdue' }, { value: 'completed', label: 'Completed' }, ...TASK_STATUSES.filter(item => item.value === 'in_progress' || item.value === 'blocked')]} />
          <Select label="Milestone filter" value={milestone} onChange={setMilestone} options={[{ value: 'all', label: 'All milestones' }, ...detail.project.milestones.map(m => ({ value: m.id, label: m.title }))]} />
          <Select label="Assignee filter" value={assignee} onChange={setAssignee} options={[{ value: 'all', label: 'Everyone' }, { value: 'me', label: 'My tasks' }, { value: 'none', label: 'Unassigned' }, ...people.filter(u => u.id !== me.id).map(u => ({ value: u.id, label: u.displayName }))]} />
        </div>
        {!items.length ? <EmptyState icon={<ListTodo className="h-5 w-5" />} title="No matching tasks" description="Add a task or adjust the filters." /> : <ul className={divide}>{items.map(task => (
          <li key={task.id} className="group flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-3 hover:bg-slate-50/70 dark:hover:bg-white/[0.02]">
            <button type="button" onClick={() => quickStatus(task, task.status === 'done' ? 'todo' : 'done')} aria-label={task.status === 'done' ? `Reopen ${task.title}` : `Complete ${task.title}`} className={cx('flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors', task.status === 'done' ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-slate-300 text-transparent hover:border-emerald-500 hover:text-emerald-500 dark:border-white/20', focusRing)}><Check className="h-3.5 w-3.5" /></button>
            <button type="button" onClick={() => open(task)} className={cx('min-w-44 flex-1 cursor-pointer rounded text-left', focusRing)}>
              <span className={cx('block text-sm font-medium text-slate-900 dark:text-white', task.status === 'done' && 'text-slate-500 line-through dark:text-slate-400')}>{task.title}</span>
              {task.description && <span className="mt-0.5 line-clamp-1 block text-xs text-slate-500 dark:text-slate-400">{task.description}</span>}
              <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                {task.assigneeUser ? <span className="inline-flex items-center gap-1.5"><UserAvatar user={task.assigneeUser} size="sm" />{task.assigneeUser.displayName}{task.assigneeUser.status === 'disabled' && ' (disabled)'}</span> : task.assignee ? <span title="Assignee from before team accounts existed">{task.assignee} · legacy</span> : <span className="text-slate-400">Unassigned</span>}
                {task.dueDate && <span className={cx('tabular-nums', task.overdue && 'font-medium text-red-600 dark:text-red-400')}>{task.overdue ? 'Overdue · ' : ''}{formatDay(task.dueDate)}</span>}
                {milestoneTitle(task.milestoneId) && <span className="inline-flex items-center gap-1"><Flag aria-hidden="true" className="h-3 w-3" />{milestoneTitle(task.milestoneId)}</span>}
              </span>
            </button>
            {(task.priority === 'urgent' || task.priority === 'high') && <Badge tone={task.priority === 'urgent' ? 'red' : 'amber'}>{task.priority}</Badge>}
            <div className="w-36 shrink-0"><Select label={`Status for ${task.title}`} size="sm" value={task.status} onChange={value => quickStatus(task, value)} options={TASK_STATUSES} /></div>
            <button type="button" aria-label={`Delete ${task.title}`} onClick={() => setDeleting(task)} className={cx('flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-400 opacity-60 hover:bg-red-50 hover:text-red-600 hover:opacity-100 focus-visible:opacity-100 group-hover:opacity-100 dark:hover:bg-red-400/10', focusRing)}><Trash2 className="h-3.5 w-3.5" /></button>
          </li>
        ))}</ul>}
      </Block>
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing === 'new' ? 'Add task' : 'Edit task'} footer={<><Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button><Button variant="primary" form="project-task-form" type="submit" loading={busy}>Save task</Button></>}>
        <form id="project-task-form" onSubmit={save} className="space-y-3"><TextField label="Task title" required maxLength={200} value={draft.title} onChange={e => setDraft(d => ({ ...d, title: e.target.value }))} /><TextArea label="Description" maxLength={4000} value={draft.description} onChange={e => setDraft(d => ({ ...d, description: e.target.value }))} /><div className="grid grid-cols-1 gap-3 sm:grid-cols-2"><Select label="Status" value={draft.status} onChange={value => setDraft(d => ({ ...d, status: value }))} options={TASK_STATUSES} /><Select label="Priority" value={draft.priority} onChange={value => setDraft(d => ({ ...d, priority: value }))} options={PRIORITIES} /><TextField label="Due date" type="date" value={draft.dueDate ?? ''} onChange={e => setDraft(d => ({ ...d, dueDate: e.target.value || null }))} /><div><span className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">Assignee</span><Select label="Assignee" value={draft.assigneeUserId ?? ''} onChange={value => setDraft(d => ({ ...d, assigneeUserId: value || null }))} options={assigneeOptions(editing && editing !== 'new' ? editing.assigneeUserId : null)} /></div></div><Select label="Milestone" value={draft.milestoneId ?? ''} onChange={value => setDraft(d => ({ ...d, milestoneId: value || null }))} options={[{ value: '', label: 'No milestone' }, ...detail.project.milestones.map(m => ({ value: m.id, label: m.title }))]} /></form>
      </Modal>
      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} danger title="Delete task?" description={deleting?.title} confirmLabel="Delete task" onConfirm={async () => { if (!deleting) return; try { onChange(await api.deleteProjectTask(detail.project.id, deleting.id)); setDeleting(null); toast.success('Task deleted') } catch (error) { toast.error('Task not deleted', (error as Error).message) } }} />
    </div>
  )
}

export function ProjectMilestones({ detail, onChange }: { detail: ProjectDetail; onChange: (detail: ProjectDetail) => void }) {
  const toast = useToast()
  const [editing, setEditing] = useState<ProjectMilestone | 'new' | null>(null)
  const [draft, setDraft] = useState<MilestoneDraft>(blankMilestone)
  const [deleting, setDeleting] = useState<ProjectMilestone | null>(null)
  const [busy, setBusy] = useState(false)
  const milestones = detail.project.milestones
  const open = (item?: ProjectMilestone) => { setEditing(item ?? 'new'); setDraft(item ? { title: item.title, description: item.description, status: item.status, dueDate: item.dueDate } : blankMilestone()) }
  const save = async (event: FormEvent) => { event.preventDefault(); setBusy(true); try { const next = editing === 'new' ? await api.createProjectMilestone(detail.project.id, draft) : await api.updateProjectMilestone(detail.project.id, editing!.id, draft); onChange(next); setEditing(null); toast.success(editing === 'new' ? 'Milestone added' : 'Milestone updated') } catch (error) { toast.error('Milestone not saved', (error as Error).message) } finally { setBusy(false) } }
  const changeStatus = async (item: ProjectMilestone, status: ProjectMilestoneStatus) => { try { onChange(await api.updateProjectMilestone(detail.project.id, item.id, { status })); toast.success(status === 'completed' ? 'Milestone completed' : 'Milestone updated') } catch (error) { toast.error('Milestone not updated', (error as Error).message) } }
  const move = async (index: number, delta: number) => { const items = [...milestones]; const [item] = items.splice(index, 1); items.splice(index + delta, 0, item); try { onChange(await api.reorderProjectMilestones(detail.project.id, items.map(i => i.id))) } catch (error) { toast.error('Order not saved', (error as Error).message) } }
  const iconBtn = 'flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:cursor-not-allowed disabled:opacity-25 dark:hover:bg-white/[0.07]'
  return (
    <div>
      <Block title="Milestones" description="Delivery checkpoints in order; each one rolls up the tasks linked to it." actions={<Button size="sm" variant="primary" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => open()}>Add milestone</Button>}>
        <ProgressSummary detail={detail} />
        {!milestones.length ? <EmptyState icon={<Flag className="h-5 w-5" />} title="No milestones yet" description="Add the first delivery checkpoint." /> : (
          <ol className="px-5 py-4">
            {milestones.map((item, index) => {
              const linked = detail.project.tasks.filter(t => t.milestoneId === item.id && t.status !== 'done')
              const last = index === milestones.length - 1
              return (
                <li key={item.id} className="relative flex gap-4 pb-6 last:pb-0">
                  {!last && <span aria-hidden="true" className="absolute left-[7px] top-5 h-full w-px bg-slate-200 dark:bg-white/10" />}
                  <span aria-hidden="true" className={cx('relative mt-1 flex h-[15px] w-[15px] shrink-0 items-center justify-center rounded-full border-2', MILESTONE_DOT[item.status])}>
                    {item.status === 'completed' && <Check className="h-2.5 w-2.5 text-white" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start gap-x-3 gap-y-2">
                      <button type="button" onClick={() => open(item)} className={cx('min-w-44 flex-1 cursor-pointer rounded text-left', focusRing)}>
                        <span className={cx('block text-sm font-semibold text-slate-900 dark:text-white', item.status === 'completed' && 'text-slate-500 dark:text-slate-400')}>{item.title}</span>
                        {item.description && <span className="mt-0.5 block text-sm text-slate-500 dark:text-slate-400">{item.description}</span>}
                        <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">{item.dueDate ? `Due ${formatDay(item.dueDate)}` : 'No due date'}</span>
                      </button>
                      {item.status === 'blocked' && <Badge tone="red"><CircleAlert className="mr-1 h-3 w-3" />Blocked</Badge>}
                      <div className="w-36 shrink-0"><Select label={`Status for ${item.title}`} size="sm" value={item.status} onChange={value => changeStatus(item, value)} options={MILESTONE_STATUSES} /></div>
                      <div className="flex shrink-0 items-center">
                        <button type="button" aria-label={`Move ${item.title} up`} disabled={index === 0} onClick={() => move(index, -1)} className={cx(iconBtn, focusRing)}><ArrowUp className="h-3.5 w-3.5" /></button>
                        <button type="button" aria-label={`Move ${item.title} down`} disabled={last} onClick={() => move(index, 1)} className={cx(iconBtn, focusRing)}><ArrowDown className="h-3.5 w-3.5" /></button>
                        <button type="button" aria-label={`Delete ${item.title}`} onClick={() => setDeleting(item)} className={cx(iconBtn, 'hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-400/10', focusRing)}><Trash2 className="h-3.5 w-3.5" /></button>
                      </div>
                    </div>
                    <div className="mt-2 flex items-center gap-3">
                      <div className="max-w-48 flex-1"><Progress value={item.completedTaskCount} max={item.taskCount || 1} label={`Tasks done for ${item.title}`} tone={item.status === 'completed' ? 'green' : 'brand'} /></div>
                      <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">{item.completedTaskCount}/{item.taskCount} tasks</span>
                    </div>
                    {linked.length > 0 && (
                      <p className="mt-1.5 truncate text-xs text-slate-500 dark:text-slate-400">Open: {linked.slice(0, 3).map(t => t.title).join(' · ')}{linked.length > 3 ? ` · +${linked.length - 3} more` : ''}</p>
                    )}
                  </div>
                </li>
              )
            })}
          </ol>
        )}
      </Block>
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing === 'new' ? 'Add milestone' : 'Edit milestone'} footer={<><Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button><Button variant="primary" form="project-milestone-form" type="submit" loading={busy}>Save milestone</Button></>}>
        <form id="project-milestone-form" onSubmit={save} className="space-y-3"><TextField label="Milestone title" required maxLength={160} value={draft.title} onChange={e => setDraft(d => ({ ...d, title: e.target.value }))} /><TextArea label="Description" maxLength={2000} value={draft.description} onChange={e => setDraft(d => ({ ...d, description: e.target.value }))} /><div className="grid grid-cols-1 gap-3 sm:grid-cols-2"><Select label="Status" value={draft.status} onChange={value => setDraft(d => ({ ...d, status: value }))} options={MILESTONE_STATUSES} /><TextField label="Due date" type="date" value={draft.dueDate ?? ''} onChange={e => setDraft(d => ({ ...d, dueDate: e.target.value || null }))} /></div></form>
      </Modal>
      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} danger title="Delete milestone?" description="Linked tasks are kept and become unassigned." confirmLabel="Delete milestone" onConfirm={async () => { if (!deleting) return; try { onChange(await api.deleteProjectMilestone(detail.project.id, deleting.id)); setDeleting(null); toast.success('Milestone deleted') } catch (error) { toast.error('Milestone not deleted', (error as Error).message) } }} />
    </div>
  )
}
