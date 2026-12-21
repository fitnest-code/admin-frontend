'use client'

import { useState } from 'react'
import Image from 'next/image'
import { Banknote, CalendarClock, Receipt, Undo2, Wallet } from 'lucide-react'
import { useSubscriptionPackageNamesQuery } from '@/modules/customers'
import type { DashboardPayment, DashboardPaymentSummary } from '@/modules/dashboard/types'
import { COLOR, formatCount, formatDateTime, formatMoney } from '../format'
import { ALL, chosen, Customer, Empty, Facts, Filter, ListPage, PlanCell, PROVIDER_OPTIONS, TwoLine, useDashboardList, useUrlRange } from './list-page'
import { PaymentMethod } from './payment-method'
import { DateTimeCell } from '@/components/ui/date-time-cell'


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
        { id: 'id', label: 'Ödəniş ID', defaultWidth: 120, minWidth: 115, render: (row) => <span className="tabular-nums">{row.paymentId}</span> },
        { id: 'paidAt', label: 'Tarix', defaultWidth: 110, minWidth: 105, render: (row) => <DateTimeCell text={formatDateTime(row.paidAt)} />, ...state.sortBy('paidAt') },
        { id: 'customer', label: 'Müştəri', defaultWidth: 270, minWidth: 210, render: (row) => <Customer id={row.userId} name={row.fullName} /> },
        {
          id: 'package', label: 'Paket', defaultWidth: 165, minWidth: 150, skeleton: 'badge',
          render: (row) => <PlanCell id={row.paymentId} name={row.packageName} months={row.durationMonths} />,
        },
        {
          id: 'method', label: 'Ödəniş üsulu', defaultWidth: 170, minWidth: 150,
          render: (row) => <PaymentMethod provider={row.paymentProvider} type={row.paymentType} fallback={row.paymentMethod} />,
        },
        {
          id: 'amount', label: 'Məbləğ', defaultWidth: 130, minWidth: 110, ...state.sortBy('amount'),
          render: (row) => (
            <TwoLine
              main={formatMoney(row.amount)}
              sub={row.transferPending ? <span className="text-amber-700">köçürmə gözlənilir</span> : null}
            />
          ),
        },
        {
          id: 'coins', label: 'FitCoin', defaultWidth: 115, minWidth: 105, skeleton: 'badge',
          render: (row) =>
            row.coinsUsed ? (
              // Spent coins: red with a minus, so the cell reads as coins taken off the balance.
              <span
                title={`${formatCount(row.coinsUsed)} FitCoin istifadə olunub`}
                className="inline-flex h-7 items-center gap-1.5 rounded-[4px] bg-[#fdecec] pr-2 pl-1 text-[13px] font-medium whitespace-nowrap text-[#c81e1e] tabular-nums"
              >
                <Image src="/images/payment-methods/fitcoin.svg" width={18} height={18} alt="" />
                −{formatCount(row.coinsUsed)}
              </span>
            ) : <Empty />,
        },
        {
          id: 'campaign', label: 'Kampaniya', defaultWidth: 190, minWidth: 140, skeleton: 'badge',
          render: (row) =>
            row.campaignName ? (
              <span title={row.campaignName} className="inline-flex h-7 max-w-full items-center rounded-[4px] bg-violet-50 px-2 text-[13px] font-medium text-violet-700">
                <span className="truncate">{row.campaignName}</span>
              </span>
            ) : <Empty />,
        },
      ]}
    >
      {summary ? (
        <Facts
          facts={[
            { label: 'Ödəniş sayı', value: formatCount(summary.count), icon: Receipt, color: COLOR.blue, trend: summary.countSparkline ?? [] },
            { label: 'Ödənilən', value: formatMoney(summary.paidAmount), icon: Banknote, color: COLOR.teal, trend: summary.paidSparkline ?? [] },
            { label: 'Geri qaytarılan', value: formatMoney(summary.refundAmount), icon: Undo2, color: COLOR.wine, trend: summary.refundSparkline ?? [] },
            { label: 'Ümumi gəlir', value: formatMoney(summary.netRevenue), icon: Wallet, color: COLOR.cyan, trend: summary.netSparkline ?? [] },
            ...(summary.pendingBnplAmount > 0
              ? [{ label: 'Taksit, köçürmə gözlənilir', value: formatMoney(summary.pendingBnplAmount), icon: CalendarClock, color: COLOR.orange, trend: summary.pendingSparkline ?? [] }]
              : []),
          ].map((fact) => ({ ...fact, trendEnd: summary.dateTo }))}
        />
      ) : null}
    </ListPage>
  )
}
