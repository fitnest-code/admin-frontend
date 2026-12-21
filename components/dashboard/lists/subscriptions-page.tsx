'use client'

import { useState } from 'react'
import { useSearchParams } from 'next/navigation'
import type { DashboardSubscription, DashboardSubscriptionSummary } from '@/modules/dashboard/types'
import { formatCount, formatDay } from '../format'
import { ALL, chosen, Customer, Filter, ListPage, PlanCell, PROVIDER_OPTIONS, Tabs, useDashboardList } from './list-page'

export function SubscriptionsPage() {
  const urlPlan = useSearchParams().get('packageId')
  const [plan, setPlan] = useState(urlPlan && /^\d+$/.test(urlPlan) ? urlPlan : ALL)
  const [provider, setProvider] = useState(ALL)
  const state = useDashboardList<DashboardSubscription, DashboardSubscriptionSummary>('subscriptions', {
    status: 'ACTIVE',
    packageId: plan === ALL ? undefined : plan,
    paymentProviders: chosen(provider),
  })
  const tabs = state.query.data?.summary.tabs ?? []

  return (
    <ListPage
      title="Aktiv abunəliklər"
      state={state}
      getRowId={(row) => row.subscriptionId}
      filters={<Filter label="Ödəniş üsulu" options={PROVIDER_OPTIONS} value={provider} onChange={setProvider} />}
      columns={[
        { id: 'customer', label: 'Müştəri', defaultWidth: 170, render: (row) => <Customer id={row.userId} name={row.fullName} phone={row.phone} /> },
        { id: 'platform', label: 'Platforma', defaultWidth: 115, render: (row) => row.platform ?? '—' },
        { id: 'registeredAt', label: 'Qeydiyyat tarixi', defaultWidth: 160, render: (row) => formatDay(row.registeredAt), ...state.sortBy('registeredAt') },
        {
          id: 'package', label: 'Paket', defaultWidth: 150, minWidth: 130, skeleton: 'badge',
          render: (row) => <PlanCell id={row.subscriptionId} name={row.packageName} months={row.durationMonths} />,
        },
        { id: 'method', label: 'Ödəniş üsulu', defaultWidth: 135, render: (row) => row.paymentMethod ?? <span className="text-muted-foreground">Ödəniş tapılmadı</span> },
        { id: 'purchasedAt', label: 'Alış tarixi', defaultWidth: 130, render: (row) => formatDay(row.purchasedAt), ...state.sortBy('purchasedAt') },
        { id: 'endAt', label: 'Bitmə tarixi', defaultWidth: 120, render: (row) => formatDay(row.endAt) },
        { id: 'entries', label: 'Giriş sayı', defaultWidth: 110, render: (row) => formatCount(row.entryCount) },
      ]}
    >
      <Tabs
        value={plan}
        onChange={setPlan}
        tabs={tabs.map((tab) => ({
          value: tab.packageId == null ? ALL : String(tab.packageId),
          label: tab.packageName ?? 'Hamısı',
          count: tab.activeCount,
          note: tab.newLast7Days > 0 ? `+${tab.newLast7Days} / 7 gün` : undefined,
        }))}
      />
    </ListPage>
  )
}
