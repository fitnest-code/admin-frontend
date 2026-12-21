'use client'

import { useState } from 'react'
import Image from 'next/image'
import { Banknote, CalendarClock, Receipt, Undo2, Wallet } from 'lucide-react'
import { useSubscriptionPackageNamesQuery } from '@/modules/customers'
import type { DashboardPayment, DashboardPaymentSummary } from '@/modules/dashboard/types'
import { COLOR, formatCount, formatDateTime, formatMoney } from '../format'
import { ALL, chosen, Customer, Facts, Filter, ListPage, PlanCell, PROVIDER_OPTIONS, useDashboardList, useUrlRange } from './list-page'
import { PaymentMethod } from './payment-method'

/** "21.12.2026 09:13" as the day, with the time under it. */
function When({ at }: { at: string }) {
  const [day, time] = formatDateTime(at).split(' ')
  return (
    <span className="leading-tight tabular-nums">
      <span className="block text-foreground">{day}</span>
      {time ? <span className="block text-xs text-muted-foreground">{time}</span> : null}
    </span>
  )
}

const NONE = <span className="text-muted-foreground">—</span>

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
        { id: 'paidAt', label: 'Tarix', defaultWidth: 120, minWidth: 110, render: (row) => <When at={row.paidAt} />, ...state.sortBy('paidAt') },
        { id: 'id', label: 'Ödəniş ID', defaultWidth: 100, minWidth: 90, render: (row) => <span className="font-medium text-muted-foreground tabular-nums">#{row.paymentId}</span> },
        { id: 'customer', label: 'Müştəri', defaultWidth: 200, minWidth: 160, render: (row) => <Customer id={row.userId} name={row.fullName} phone={row.phone} /> },
        {
          id: 'package', label: 'Paket', defaultWidth: 150, minWidth: 130, skeleton: 'badge',
          render: (row) => <PlanCell id={row.paymentId} name={row.packageName} months={row.durationMonths} />,
        },
        {
          id: 'method', label: 'Ödəniş üsulu', defaultWidth: 170, minWidth: 150,
          render: (row) => <PaymentMethod provider={row.paymentProvider} type={row.paymentType} fallback={row.paymentMethod} />,
        },
        {
          id: 'amount', label: 'Məbləğ', defaultWidth: 130, minWidth: 110, ...state.sortBy('amount'),
          render: (row) => (
            <span className="leading-tight">
              <span className="block font-semibold text-foreground tabular-nums">{formatMoney(row.amount)}</span>
              {row.transferPending ? <span className="block text-xs text-amber-700">köçürmə gözlənilir</span> : null}
            </span>
          ),
        },
        {
          id: 'coins', label: 'FitCoin', defaultWidth: 110, minWidth: 90,
          render: (row) =>
            row.coinsUsed ? (
              <span className="inline-flex items-center gap-1.5 font-medium text-foreground tabular-nums">
                <Image src="/coin.svg" width={16} height={16} alt="" />
                {formatCount(row.coinsUsed)}
              </span>
            ) : NONE,
        },
        {
          id: 'campaign', label: 'Kampaniya', defaultWidth: 190, minWidth: 140, skeleton: 'badge',
          render: (row) =>
            row.campaignName ? (
              <span title={row.campaignName} className="inline-flex h-7 max-w-full items-center rounded-[4px] bg-violet-50 px-2 text-[13px] font-medium text-violet-700">
                <span className="truncate">{row.campaignName}</span>
              </span>
            ) : NONE,
        },
      ]}
    >
      {summary ? (
        <Facts
          facts={[
            { label: 'Ödəniş sayı', value: formatCount(summary.count), icon: Receipt, color: COLOR.blue },
            { label: 'Ödənilən', value: formatMoney(summary.paidAmount), icon: Banknote, color: COLOR.teal },
            { label: 'Geri qaytarılan', value: formatMoney(summary.refundAmount), icon: Undo2, color: COLOR.wine },
            { label: 'Ümumi gəlir', value: formatMoney(summary.netRevenue), icon: Wallet, color: COLOR.cyan },
            ...(summary.pendingBnplAmount > 0
              ? [{ label: 'Taksit, köçürmə gözlənilir', value: formatMoney(summary.pendingBnplAmount), note: 'gəlirə daxil deyil', icon: CalendarClock, color: COLOR.orange }]
              : []),
          ]}
        />
      ) : null}
    </ListPage>
  )
}
