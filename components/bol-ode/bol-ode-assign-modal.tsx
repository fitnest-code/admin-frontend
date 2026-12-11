'use client'

import { useState } from 'react'
import { useT } from '@/lib/i18n'
import { useRawSubscriptionPackages } from '@/lib/query/use-subscriptions'

const CONTROL = 'mt-1 h-12 w-full rounded-xl border border-[#DFE2E6] bg-white px-3 text-base'

interface Props {
  packageId: number | null
  optionId: number | null
  pending: boolean
  onClose: () => void
  onConfirm: (override: { packageId: number; optionId: number }) => void
}

/** Package and duration are prefilled from the application and editable; the payment method is fixed. */
export function BolOdeAssignModal({ packageId, optionId, pending, onClose, onConfirm }: Props) {
  const t = useT().bolOde
  const { data: packages = [], isLoading } = useRawSubscriptionPackages()
  const [planId, setPlanId] = useState(packageId)
  const [selected, setSelected] = useState(optionId)

  const active = packages.filter((p) => p.is_active !== false || p.package_id === packageId)
  const options = (active.find((p) => p.package_id === planId)?.duration_options ?? []).filter(
    (o) => o.is_active !== false || o.option_id === optionId,
  )
  const valid = planId != null && options.some((o) => o.option_id === selected)

  return (
    <div className="fixed inset-0 z-[999999] flex items-center justify-center bg-black/40 p-4">
      <div role="dialog" aria-modal="true" className="w-full max-w-md space-y-4 rounded-xl bg-white p-6 shadow-2xl">
        <h2 className="text-lg font-bold text-[#19244A]">{t.assign}</h2>
        <label className="block text-sm">
          {t.packageName}
          <select
            className={CONTROL}
            value={planId ?? ''}
            disabled={isLoading}
            onChange={(e) => {
              setPlanId(Number(e.target.value))
              setSelected(null)
            }}
          >
            <option value="">—</option>
            {active.map((p) => (
              <option key={p.package_id} value={p.package_id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          {t.duration}
          <select
            className={CONTROL}
            value={selected ?? ''}
            disabled={isLoading}
            onChange={(e) => setSelected(Number(e.target.value))}
          >
            <option value="">—</option>
            {options.map((o) => (
              <option key={o.option_id} value={o.option_id}>
                {o.duration_months} {t.months}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          {t.paymentMethod}
          <input className={`${CONTROL} text-[#8A8F98]`} value="Birbank — Böl ödə 🔒" disabled readOnly />
        </label>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={!valid || pending}
            onClick={() => valid && onConfirm({ packageId: planId, optionId: selected as number })}
            className="h-12 flex-1 rounded-lg bg-[#19244A] text-sm font-bold text-white disabled:opacity-50"
          >
            {pending ? t.saving : t.save}
          </button>
          <button type="button" onClick={onClose} className="h-12 flex-1 rounded-lg border border-[#D0D5DD] text-sm">
            {t.reopenCancel}
          </button>
        </div>
      </div>
    </div>
  )
}
