import type { ReactNode } from 'react'
import { ChevronLeft } from 'lucide-react'
import { cx, focusRing } from './styles'

type Props = {
  title: ReactNode
  description?: ReactNode
  /** Primary and secondary page actions, right-aligned (wraps under the title on phones). */
  actions?: ReactNode
  /** Link back to the parent list when the page is a record workspace. */
  back?: { label: string; onClick: () => void }
  /** Small supporting line above the title (e.g. the record's reference). */
  eyebrow?: ReactNode
  /** Badges / key facts rendered under the description. */
  meta?: ReactNode
  /** Lower the heading to h2 when the page already has a section-level h1. */
  level?: 1 | 2
  className?: string
}

/** One page header for every admin screen: title, one-line purpose, a disciplined action area. */
export default function PageHeader({ title, description, actions, back, eyebrow, meta, level = 1, className }: Props) {
  const Heading = level === 1 ? 'h1' : 'h2'
  return (
    <header className={cx('mb-6', className)}>
      {back && (
        <button
          type="button"
          onClick={back.onClick}
          className={cx('-ml-1.5 mb-2 inline-flex h-7 cursor-pointer items-center gap-0.5 rounded-md pl-1 pr-2 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-900/[0.05] hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.06] dark:hover:text-white', focusRing)}
        >
          <ChevronLeft aria-hidden="true" className="h-3.5 w-3.5" />
          {back.label}
        </button>
      )}
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 flex-1 basis-72">
          {eyebrow && <div className="mb-1 text-xs font-medium text-slate-500 dark:text-slate-400">{eyebrow}</div>}
          <Heading className="text-[22px] font-semibold leading-tight tracking-[-0.02em] text-slate-900 sm:text-2xl dark:text-white">{title}</Heading>
          {description && <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-500 dark:text-slate-400">{description}</p>}
          {meta && <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">{meta}</div>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  )
}
