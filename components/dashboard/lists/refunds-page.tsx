'use client'

import { useState } from 'react'
import { cn } from '@/lib/utils'
import { useSubscriptionPackageNamesQuery } from '@/modules/customers'
import type {
  DashboardRefund,
  DashboardRefundSummary,
  RefundBankStatus,
  RefundType,
  SubscriptionEffect,
} from '@/modules/dashboard/types'
import { formatCount, formatDateTime, formatDay, formatMoney } from '../format'
import { ALL, chosen, Customer, Facts, Filter, ListPage, PROVIDER_OPTIONS, Tabs, useDashboardList, useUrlRange } from './list-page'

const TYPE_LABEL: Record<RefundType, string> = { FULL: 'Tam', PARTIAL: 'Qismən', REVERSAL: 'Ləğv (eyni gün)' }

const BANK_STATUS: Record<RefundBankStatus, { label: string; className: string }> = {
  SUCCESS: { label: 'Təsdiqlənib', className: 'bg-emerald-50 text-emerald-700' },
  PENDING: { label: 'Gözləyir', className: 'bg-amber-50 text-amber-800' },
  BANK_NEGOTIATION: { label: 'Bankla danışıqda', className: 'bg-amber-50 text-amber-800' },
  FAILED: { label: 'Uğursuz', className: 'bg-red-50 text-red-700' },
}

const EFFECT_LABEL: Record<SubscriptionEffect, string> = {
  CANCELLED: 'Ləğv edilib',
  CONTINUES: 'Davam edir',
  PENDING_CANCEL: 'Ləğvi gözlənilir',
}

export function RefundsPage() {
  const [range, setRange] = useUrlRange()
  const [bankStatus, setBankStatus] = useState(ALL)
  const [type, setType] = useState(ALL)
  const [provider, setProvider] = useState(ALL)
  const [plan, setPlan] = useState(ALL)
  const [afterVisits, setAfterVisits] = useState(false)
  const plans = useSubscriptionPackageNamesQuery().data ?? []
  const state = useDashboardList<DashboardRefund, DashboardRefundSummary>('refunds', {
    datePreset: 'CUSTOM',
    ...range,
    bankStatus: bankStatus === ALL ? undefined : bankStatus,
    types: chosen(type),
    paymentProviders: chosen(provider),
    packageIds: chosen(plan),
    onlyAfterVisits: afterVisits || undefined,
  })
  const summary = state.query.data?.summary
  const statuses = Object.keys(BANK_STATUS) as RefundBankStatus[]

  return (
    <ListPage
      title="Geri qaytarmalar"
      state={state}
      range={range}
      onRangeChange={setRange}
      getRowId={(row) => row.refundId}
      rowNote={(row) =>
        row.gymObligationRemaining > 0 ? `Zala öhdəlik qalır · ${formatMoney(row.gymObligationRemaining)}` : null
      }
      filters={
        <>
          <label className="flex cursor-pointer items-center gap-2 px-1 text-xs font-medium text-muted-foreground">
            <input
              type="checkbox"
              checked={afterVisits}
              onChange={(event) => setAfterVisits(event.target.checked)}
              className="size-4 accent-[#00B4CC]"
            />
            Yalnız zala girişdən sonra
          </label>
          <Filter
            label="Növ"
            options={[
              { value: ALL, label: 'Bütün növlər' },
              ...Object.entries(TYPE_LABEL).map(([value, label]) => ({ value, label })),
            ]}
            value={type}
            onChange={setType}
          />
          <Filter label="Ödəniş üsulu" options={PROVIDER_OPTIONS} value={provider} onChange={setProvider} />
          <Filter
            label="Paket"
            options={[{ value: ALL, label: 'Bütün paketlər' }, ...plans.map(({ id, name }) => ({ value: String(id), label: name }))]}
            value={plan}
            onChange={setPlan}
          />
        </>
      }
      columns={[
        {
          id: 'date', label: 'Tarix', defaultWidth: 170, ...state.sortBy('refundedAt'),
          render: (row) => (
            <>
              {formatDateTime(row.initiatedAt)}
              <span className="block text-xs text-muted-foreground">
                {row.bankConfirmedAt ? `bank: ${formatDateTime(row.bankConfirmedAt)}` : 'bank təsdiqi yoxdur'}
              </span>
            </>
          ),
        },
        { id: 'customer', label: 'Müştəri', defaultWidth: 190, render: (row) => <Customer id={row.userId} name={row.fullName} phone={row.phone} /> },
        {
          id: 'package', label: 'Paket', defaultWidth: 110,
          render: (row) => (
            <>
              {row.packageName ?? '—'}
              {row.durationMonths ? <span className="block text-xs text-muted-foreground">{row.durationMonths} ay</span> : null}
            </>
          ),
        },
        {
          id: 'payment', label: 'Ödəniş', defaultWidth: 180,
          render: (row) => (
            <>
              {formatMoney(row.originalAmount)}, {row.paymentMethod ?? '—'}
              <span className="block text-xs text-muted-foreground">
                ID {row.originalPaymentId}, {formatDay(row.originalPaidAt)}
              </span>
            </>
          ),
        },
        {
          id: 'amount', label: 'Qaytarılan', defaultWidth: 150, ...state.sortBy('amount'),
          render: (row) => (
            <>
              <span className="font-medium tabular-nums">{formatMoney(row.refundedAmount)}</span>
              <span className="block text-xs text-muted-foreground">{TYPE_LABEL[row.type]}</span>
            </>
          ),
        },
        {
          id: 'bank', label: 'Bank statusu', defaultWidth: 150,
          render: (row) => (
            <span className={cn('inline-block rounded-full px-2 py-0.5 text-xs font-medium', BANK_STATUS[row.bankStatus].className)}>
              {BANK_STATUS[row.bankStatus].label}
            </span>
          ),
        },
        {
          id: 'subscription', label: 'Abunəlik', defaultWidth: 140,
          render: (row) => (
            <>
              {row.subscriptionEffect ? EFFECT_LABEL[row.subscriptionEffect] : '—'}
              {row.fitcoinReversed ? <span className="block text-xs text-muted-foreground">FitCoin geri alınıb</span> : null}
            </>
          ),
        },
        {
          id: 'usage', label: 'Qaytarmadan əvvəl', defaultWidth: 180,
          render: ({ usageBeforeRefund: { daysSinceStart, visitCount } }) =>
            `${daysSinceStart == null ? '' : `${daysSinceStart} gün, `}${visitCount} giriş`,
        },
        { id: 'admin', label: 'Kim başladıb', defaultWidth: 150, render: (row) => row.initiatedBy ?? '—' },
      ]}
    >
      {summary ? (
        <>
          <Facts
            facts={[
              { label: 'Qaytarılan', value: formatMoney(summary.amount), note: `${formatCount(summary.count)} geri qaytarma` },
              { label: 'Ödəniləndə payı', value: summary.refundRatePct == null ? '—' : `${summary.refundRatePct.toFixed(1)}%` },
              {
                label: 'Alışdan qaytarmaya',
                value: summary.avgDaysPurchaseToRefund == null ? '—' : `${summary.avgDaysPurchaseToRefund.toFixed(1)} gün`,
                note: 'orta müddət',
              },
              { label: 'Gözləyən', value: formatMoney(summary.pending.amount), note: `${formatCount(summary.pending.count)} geri qaytarma` },
              ...summary.byPaymentMethod.map(({ paymentMethod, amount, count }) => ({
                label: paymentMethod,
                value: formatMoney(amount),
                note: `${formatCount(count)} geri qaytarma`,
              })),
            ]}
          />
          <Tabs
            value={bankStatus}
            onChange={setBankStatus}
            tabs={[
              { value: ALL, label: 'Hamısı', count: Object.values(summary.bankStatusCounts).reduce((sum, n) => sum + n, 0) },
              ...statuses.map((status) => ({
                value: status,
                label: BANK_STATUS[status].label,
                count: summary.bankStatusCounts[status] ?? 0,
              })),
            ]}
          />
        </>
      ) : null}
    </ListPage>
  )
}
