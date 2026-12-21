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
import { ALL, chosen, Customer, Empty, Facts, Filter, ListPage, PlanCell, PROVIDER_OPTIONS, Tabs, TwoLine, useDashboardList, useUrlRange } from './list-page'
import { DateTimeCell } from '@/components/ui/date-time-cell'
import { StatusBadge, type StatusTone } from '@/components/ui/status-badge'

const TYPE_LABEL: Record<RefundType, string> = { FULL: 'Tam', PARTIAL: 'Qismən', REVERSAL: 'Ləğv (eyni gün)' }

const BANK_STATUS: Record<RefundBankStatus, { label: string; tone: StatusTone }> = {
  SUCCESS: { label: 'Təsdiqlənib', tone: 'success' },
  PENDING: { label: 'Gözləyir', tone: 'warning' },
  BANK_NEGOTIATION: { label: 'Bankla danışıqda', tone: 'warning' },
  FAILED: { label: 'Uğursuz', tone: 'danger' },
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
            <DateTimeCell text={formatDateTime(row.initiatedAt)} />
          ),
        },
        { id: 'customer', label: 'Müştəri', defaultWidth: 230, minWidth: 200, render: (row) => <Customer id={row.userId} name={row.fullName} /> },
        {
          id: 'package', label: 'Paket', defaultWidth: 165, minWidth: 150, skeleton: 'badge',
          render: (row) => <PlanCell id={row.refundId} name={row.packageName} months={row.durationMonths} />,
        },
        {
          id: 'payment', label: 'Ödəniş', defaultWidth: 180,
          render: (row) => (
            <TwoLine
              main={`${formatMoney(row.originalAmount)}${row.paymentMethod ? `, ${row.paymentMethod}` : ''}`}
              sub={`ID ${row.originalPaymentId}, ${formatDay(row.originalPaidAt)}`}
            />
          ),
        },
        {
          id: 'amount', label: 'Qaytarılan', defaultWidth: 150, ...state.sortBy('amount'),
          render: (row) => (
            <TwoLine main={formatMoney(row.refundedAmount)} sub={TYPE_LABEL[row.type]} />
          ),
        },
        {
          id: 'bank', label: 'Bank statusu', defaultWidth: 150,
          render: (row) => (
            <span className="flex flex-col items-start gap-1">
              <StatusBadge tone={BANK_STATUS[row.bankStatus].tone}>{BANK_STATUS[row.bankStatus].label}</StatusBadge>
              <span className="text-xs tabular-nums">
                {row.bankConfirmedAt ? formatDateTime(row.bankConfirmedAt) : 'bank təsdiqi yoxdur'}
              </span>
            </span>
          ),
        },
        {
          id: 'subscription', label: 'Abunəlik', defaultWidth: 140,
          render: (row) => (
            row.subscriptionEffect || row.fitcoinReversed ? (
              <TwoLine
                main={row.subscriptionEffect ? EFFECT_LABEL[row.subscriptionEffect] : <Empty />}
                sub={row.fitcoinReversed ? 'FitCoin geri alınıb' : null}
              />
            ) : (
              <Empty />
            )
          ),
        },
        {
          id: 'usage', label: 'Qaytarmadan əvvəl', defaultWidth: 180,
          render: ({ usageBeforeRefund: { daysSinceStart, visitCount } }) =>
            `${daysSinceStart == null ? '' : `${daysSinceStart} gün, `}${visitCount} giriş`,
        },
        { id: 'admin', label: 'Kim başladıb', defaultWidth: 150, render: (row) => row.initiatedBy ?? <Empty /> },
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
