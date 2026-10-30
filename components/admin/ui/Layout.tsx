import type { ComponentType, ReactNode } from 'react'
import { cx, focusRing, sectionTitle, surface } from './styles'

export type Stat = {
  label: string
  value: ReactNode
  hint?: ReactNode
  /** Draws the number in the alert colour (overdue work, failures). */
  alert?: boolean
  icon?: ComponentType<{ className?: string }>
  onClick?: () => void
}

/** A single strip of key numbers separated by hairlines: replaces a row of separate KPI cards. */
export function StatStrip({ stats, label, className }: { stats: Stat[]; label: string; className?: string }) {
  return (
    <section
      aria-label={label}
      className={cx('grid gap-px overflow-hidden rounded-xl border border-slate-200/70 bg-slate-200/70 dark:border-white/[0.07] dark:bg-white/[0.07]', className)}
      style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 9.5rem), 1fr))' }}
    >
      {stats.map(stat => {
        const body = (
          <>
            <span className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              {stat.icon && <stat.icon aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />}
              <span className="truncate">{stat.label}</span>
            </span>
            <span className={cx('mt-1 block truncate text-xl font-semibold tabular-nums tracking-tight', stat.alert ? 'text-red-600 dark:text-red-400' : 'text-slate-900 dark:text-white')}>{stat.value}</span>
            <span className="mt-0.5 block h-4 truncate text-[11px] text-slate-400 dark:text-slate-500">{stat.hint}</span>
          </>
        )
        const cell = 'min-w-0 bg-white px-4 py-3 text-left dark:bg-[#0b0e15]'
        return stat.onClick ? (
          <button key={stat.label} type="button" onClick={stat.onClick} className={cx(cell, 'cursor-pointer transition-colors hover:bg-slate-50 focus-visible:relative focus-visible:z-10 dark:hover:bg-[#10141d]', focusRing)}>
            {body}
          </button>
        ) : (
          <div key={stat.label} className={cell}>
            {body}
          </div>
        )
      })}
    </section>
  )
}

/** Settings-style row: a short title and explanation on the left, the controls on the right. */
export function FormSection({ title, description, children, actions, className, id }: { title: ReactNode; description?: ReactNode; children: ReactNode; actions?: ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} className={cx('grid gap-x-10 gap-y-4 border-t border-slate-200/70 py-7 first:border-t-0 first:pt-0 lg:grid-cols-[17rem_minmax(0,1fr)] dark:border-white/[0.07]', className)}>
      <div className="min-w-0">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h3>
        {description && <p className="mt-1 text-sm leading-relaxed text-slate-500 dark:text-slate-400">{description}</p>}
        {actions && <div className="mt-3 flex flex-wrap gap-2">{actions}</div>}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  )
}

/** Titled block inside a page: a flat heading above the content, which sits in one surface. */
export function Block({ title, description, actions, children, boxed = true, className, bodyClassName }: { title?: ReactNode; description?: ReactNode; actions?: ReactNode; children: ReactNode; boxed?: boolean; className?: string; bodyClassName?: string }) {
  return (
    <section className={className}>
      {(title || actions) && (
        <div className="mb-2.5 flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
          <div className="min-w-0">
            {title && <h2 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h2>}
            {description && <p className="text-xs text-slate-500 dark:text-slate-400">{description}</p>}
          </div>
          {actions && <div className="flex items-center gap-1.5">{actions}</div>}
        </div>
      )}
      <div className={cx(boxed && surface, bodyClassName)}>{children}</div>
    </section>
  )
}

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cx(sectionTitle, className)}>{children}</p>
}
