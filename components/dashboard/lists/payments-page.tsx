'use client'

import { useState } from 'react'
import { useSubscriptionPackageNamesQuery } from '@/modules/customers'
import type { DashboardPayment, DashboardPaymentSummary } from '@/modules/dashboard/types'
import { formatCount, formatDateTime, formatMoney } from '../format'
import { ALL, chosen, Customer, Facts, Filter, ListPage, PROVIDER_OPTIONS, useDashboardList, useUrlRange } from './list-page'

const DURATION_OPTIONS = [
  { value: ALL, label: 'Bütün müddətlər' },
  ...[1, 3, 6, 12].map((months) => ({ value: String(months), label: `${months} ay` })),
]

const PLATFORM_OPTIONS = [
  { value: ALL, label: 'Bütün platformalar' },
  { value: 'iOS', label: 'iOS' },
  { value: 'Android', label: 'Android' },
]

export function PaymentsPage() {
  const [range, setRange] = useUrlRange()
  const [provider, setProvider] = useState(ALL)
  const [plan, setPlan] = useState(ALL)
  const [duration, setDuration] = useState(ALL)
  const [platform, setPlatform] = useState(ALL)
  const plans = useSubscriptionPackageNamesQuery().data ?? []
  const state = useDashboardList<DashboardPayment, DashboardPaymentSummary>('payments', {
    datePreset: 'CUSTOM',
    ...range,
    paymentProviders: chosen(provider),
    packageIds: chosen(plan),
    durations: chosen(duration),
    platform: platform === ALL ? undefined : platform,
  })
  const summary = state.query.data?.summary

  return (
    <ListPage
      title="Uğurlu ödənişlər"
      state={state}
      range={range}
      onRangeChange={setRange}
      getRowId={(row) => row.paymentId}
      filters={
        <>
          <Filter label="Ödəniş üsulu" options={PROVIDER_OPTIONS} value={provider} onChange={setProvider} />
          <Filter
            label="Paket"
            options={[{ value: ALL, label: 'Bütün paketlər' }, ...plans.map(({ id, name }) => ({ value: String(id), label: name }))]}
            value={plan}
            onChange={setPlan}
          />
          <Filter label="Müddət" options={DURATION_OPTIONS} value={duration} onChange={setDuration} />
          <Filter label="Platforma" options={PLATFORM_OPTIONS} value={platform} onChange={setPlatform} />
        </>
      }
      columns={[
        { id: 'paidAt', label: 'Tarix', defaultWidth: 150, render: (row) => formatDateTime(row.paidAt), ...state.sortBy('paidAt') },
        { id: 'id', label: 'Ödəniş ID', defaultWidth: 110, render: (row) => row.paymentId },
        { id: 'customer', label: 'Müştəri', defaultWidth: 210, render: (row) => <Customer id={row.userId} name={row.fullName} phone={row.phone} /> },
        { id: 'package', label: 'Paket', defaultWidth: 110, render: (row) => row.packageName ?? '—' },
        { id: 'duration', label: 'Müddət', defaultWidth: 90, render: (row) => (row.durationMonths ? `${row.durationMonths} ay` : '—') },
        { id: 'method', label: 'Ödəniş üsulu', defaultWidth: 160, render: (row) => row.paymentMethod ?? '—' },
        { id: 'amount', label: 'Məbləğ', defaultWidth: 110, render: (row) => <span className="font-medium tabular-nums">{formatMoney(row.amount)}</span>, ...state.sortBy('amount') },
        { id: 'note', label: 'Qeyd', defaultWidth: 200, render: (row) => <span className="text-muted-foreground">{row.discountNote ?? '—'}</span> },
      ]}
    >
      {summary ? (
        <Facts
          facts={[
            { label: 'Ödəniş sayı', value: formatCount(summary.count) },
            { label: 'Ödənilən', value: formatMoney(summary.paidAmount) },
            { label: 'Geri qaytarılan', value: formatMoney(summary.refundAmount) },
            { label: 'Ümumi gəlir', value: formatMoney(summary.netRevenue) },
            ...(summary.pendingBnplAmount > 0
              ? [{ label: 'Taksit, köçürmə gözlənilir', value: formatMoney(summary.pendingBnplAmount), note: 'gəlirə daxil deyil' }]
              : []),
          ]}
        />
      ) : null}
    </ListPage>
  )
}
