'use client'

import { useEffect, useState } from 'react'
import { api } from '@/lib/admin/api'
import { formatMoney } from '@/lib/admin/format'
import { useDebounced } from '@/lib/admin/hooks'
import type { CatalogService } from '@/lib/admin/templates'
import { Badge } from '../../ui/Badge'
import { EmptyState, Skeleton } from '../../ui/Controls'
import { SearchInput } from '../../ui/Inputs'
import { Modal } from '../../ui/Overlay'
import { cx, divide, focusRing } from '../../ui/styles'

/**
 * Searchable catalog picker for the Preventivo editor. It only hands the chosen service to `onPick`;
 * the editor copies the values into a new, editable line, so the document never references the catalog.
 */
export default function ServicePicker({ open, onClose, onPick, currency }: { open: boolean; onClose: () => void; onPick: (service: CatalogService) => void; currency: string }) {
  const [query, setQuery] = useState('')
  const debounced = useDebounced(query.trim(), 250)
  const [services, setServices] = useState<CatalogService[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    const controller = new AbortController()
    api
      .catalogServices(debounced, controller.signal)
      .then(result => {
        setServices(result.services)
        setError(null)
      })
      .catch(err => {
        if ((err as Error).name !== 'AbortError') setError((err as Error).message)
      })
    return () => controller.abort()
  }, [open, debounced])

  return (
    <Modal open={open} onClose={onClose} size="lg" title="Add from service catalog" description="The service is copied into a new line. Edit it freely; later catalog changes do not affect this document.">
      <div className="space-y-3">
        <SearchInput value={query} onChange={setQuery} placeholder="Search services" label="Search services" />
        {error ? (
          <p role="alert" className="text-sm text-red-600 dark:text-red-300">
            {error}
          </p>
        ) : !services ? (
          <Skeleton className="h-32" />
        ) : !services.length ? (
          <EmptyState title={debounced ? 'No matching services' : 'The catalog is empty'} description={debounced ? undefined : 'Add services in Settings → Templates.'} />
        ) : (
          <ul aria-label="Services" className={cx('max-h-[50vh] overflow-y-auto rounded-lg border border-slate-200 dark:border-white/10', divide)}>
            {services.map(service => {
              const mismatch = service.unitPrice !== null && service.currency !== currency
              return (
                <li key={service.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onPick(service)
                      onClose()
                    }}
                    className={cx('flex w-full cursor-pointer items-start gap-3 px-3 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-white/[0.04]', focusRing)}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2 text-sm font-medium text-slate-900 dark:text-white">
                        {service.title}
                        {service.category && <Badge tone="blue">{service.category}</Badge>}
                      </span>
                      {service.description && <span className="mt-0.5 line-clamp-2 block text-xs text-slate-500 dark:text-slate-400">{service.description}</span>}
                    </span>
                    <span className="shrink-0 text-right text-sm tabular-nums text-slate-700 dark:text-slate-200">
                      {service.unitPrice === null ? <span className="text-slate-400">No price</span> : formatMoney(service.unitPrice, service.currency ?? 'EUR')}
                      {mismatch && <span className="block text-[11px] text-amber-600 dark:text-amber-300">Price not copied ({currency} document)</span>}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </Modal>
  )
}
