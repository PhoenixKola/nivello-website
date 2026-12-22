'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { AlertTriangle, CheckCircle2 } from 'lucide-react'
import { api } from '@/lib/admin/api'
import type { BillingMeta, BillingProfile } from '@/lib/admin/types'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { Skeleton, Switch } from '../../ui/Controls'
import { TextField } from '../../ui/Inputs'
import { FormSection } from '../../ui/Layout'
import { Select } from '../../ui/Listbox'
import { useToast } from '../../ui/Toast'

/** Settings → Billing: Nivello's own fiscal identity for Fatture. Nothing is pre-filled or invented. */
export default function BillingSettings() {
  const toast = useToast()
  const [meta, setMeta] = useState<BillingMeta | null>(null)
  const [form, setForm] = useState<BillingProfile | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    api
      .billing()
      .then(result => {
        if (cancelled) return
        setMeta(result)
        setForm(result.profile)
      })
      .catch(err => !cancelled && setError(err.message))
    return () => {
      cancelled = true
    }
  }, [])

  if (error && !meta) return <Card><p role="alert" className="p-5 text-sm text-red-600 dark:text-red-300">{error}</p></Card>
  if (!meta || !form) return <Skeleton className="h-96" />

  const set = <K extends keyof BillingProfile>(key: K, value: BillingProfile[K]) => setForm(f => (f ? { ...f, [key]: value } : f))
  const save = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    try {
      const result = await api.saveBilling(form)
      setMeta(result)
      setForm(result.profile)
      toast.success('Billing profile saved')
    } catch (err) {
      toast.error('Not saved', (err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const ready = meta.missing.length === 0
  return (
    <form onSubmit={save} noValidate>
      <div
        role="status"
        className={ready ? 'mb-8 flex items-start gap-3 rounded-xl bg-emerald-50 p-4 dark:bg-emerald-400/10' : 'mb-8 flex items-start gap-3 rounded-xl bg-amber-50 p-4 dark:bg-amber-400/10'}
      >
        {ready ? <CheckCircle2 aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-300" /> : <AlertTriangle aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-300" />}
        <div className="text-sm">
          <p className="font-semibold text-slate-900 dark:text-white">{ready ? 'Ready to finalize Fatture' : 'Fatture cannot be finalized yet'}</p>
          <p className="mt-0.5 text-slate-600 dark:text-slate-300">
            {ready ? 'These details are copied into each Fattura when it is finalized, so later edits never change issued documents.' : `Missing: ${meta.missing.join(', ')}.`} Use the details registered with the Agenzia delle Entrate; this information is stored privately on the server.
          </p>
        </div>
      </div>

      <FormSection title="Fiscal identity" description="Cedente / prestatore: who issues the Fatture.">
        <Card className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
          <TextField label="Legal name (denominazione)" wrapperClassName="sm:col-span-2" maxLength={80} value={form.name} onChange={e => set('name', e.target.value)} />
          <TextField label="Partita IVA" inputMode="numeric" maxLength={11} value={form.vatNumber} onChange={e => set('vatNumber', e.target.value.replace(/\s/g, ''))} />
          <TextField label="Codice fiscale (if different)" maxLength={16} value={form.taxCode} onChange={e => set('taxCode', e.target.value.toUpperCase())} />
          <div className="sm:col-span-2">
            <span className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">Regime fiscale</span>
            <Select
              label="Regime fiscale"
              value={form.taxRegime}
              onChange={v => set('taxRegime', v)}
              options={[{ value: '', label: 'Choose the regime registered for Nivello' }, ...Object.entries(meta.taxRegimes).map(([value, label]) => ({ value, label: `${value} — ${label}` }))]}
            />
          </div>
          <TextField label="PEC" type="email" maxLength={200} value={form.pec} onChange={e => set('pec', e.target.value)} />
          <TextField label="Transmitter tax ID (optional)" maxLength={28} hint="Leave empty to use the Partita IVA in the SdI file name." value={form.transmitterId} onChange={e => set('transmitterId', e.target.value.toUpperCase())} />
        </Card>
      </FormSection>

      <FormSection title="Registered address" description="Sede legale, and the contact details printed on invoices.">
        <Card className="grid grid-cols-6 gap-4 p-5">
          <TextField label="Address" wrapperClassName="col-span-6 sm:col-span-4" maxLength={60} value={form.address} onChange={e => set('address', e.target.value)} />
          <TextField label="Number" wrapperClassName="col-span-2 sm:col-span-2" maxLength={8} value={form.streetNumber} onChange={e => set('streetNumber', e.target.value)} />
          <TextField label="CAP" wrapperClassName="col-span-4 sm:col-span-2" inputMode="numeric" maxLength={5} value={form.postalCode} onChange={e => set('postalCode', e.target.value)} />
          <TextField label="Comune" wrapperClassName="col-span-6 sm:col-span-2" maxLength={60} value={form.city} onChange={e => set('city', e.target.value)} />
          <TextField label="Provincia" wrapperClassName="col-span-3 sm:col-span-1" maxLength={2} value={form.province} onChange={e => set('province', e.target.value.toUpperCase())} />
          <TextField label="Country" wrapperClassName="col-span-3 sm:col-span-1" maxLength={2} value={form.country} onChange={e => set('country', e.target.value.toUpperCase())} />
          <TextField label="Email (shown on invoices)" wrapperClassName="col-span-6 sm:col-span-3" type="email" maxLength={200} value={form.email} onChange={e => set('email', e.target.value)} />
          <TextField label="Phone" wrapperClassName="col-span-6 sm:col-span-3" maxLength={20} value={form.phone} onChange={e => set('phone', e.target.value)} />
        </Card>
      </FormSection>

      <FormSection title="Payment details" description="Optional. Bank details are included in the XML and the courtesy PDF only when you choose so.">
        <Card className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
          <TextField label="IBAN" maxLength={34} value={form.iban} onChange={e => set('iban', e.target.value.toUpperCase().replace(/\s/g, ''))} />
          <TextField label="Bank" maxLength={80} value={form.bankName} onChange={e => set('bankName', e.target.value)} />
          <TextField label="Default payment terms" wrapperClassName="sm:col-span-2" maxLength={200} value={form.defaultPaymentTerms} onChange={e => set('defaultPaymentTerms', e.target.value)} placeholder="e.g. Bonifico a 30 giorni data fattura" />
          <div className="border-t border-slate-100 pt-4 sm:col-span-2 dark:border-white/[0.06]">
            <Switch checked={form.showBankDetails} onChange={v => set('showBankDetails', v)} label="Show bank details on the courtesy PDF" />
          </div>
        </Card>
      </FormSection>

      <div className="sticky bottom-0 z-10 flex justify-end border-t border-slate-200/70 bg-admin-canvas/90 py-3 backdrop-blur-md dark:border-white/[0.07] dark:bg-admin-ink/90">
        <Button type="submit" variant="primary" loading={busy}>
          Save billing profile
        </Button>
      </div>
    </form>
  )
}
