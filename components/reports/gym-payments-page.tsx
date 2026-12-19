'use client'

import { useState, useEffect, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { QrCode, RotateCcw } from 'lucide-react'
import { planTier } from '@/modules/subscriptions/plan-tier'
import { presetRange, type LocalDateRangeParams } from '@/modules/dashboard/period'
import { DateFilter } from '@/components/dashboard/date-filter'
import { SubscriptionBadge } from '@/components/ui/subscription-badge'
import { AdminDataTable, type AdminDataTableColumn } from '@/components/ui/admin-data-table'
import { useT } from '@/lib/i18n'
import { apiGet, apiDelete } from '@/lib/api/client'

const AZN = new Intl.NumberFormat('az-AZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

const rowId = (row: any) => `${row.gymId}_${row.packageId}`

const tier = (pkgName: string) => {
  const t = planTier(pkgName) ?? 'bronze'
  return t[0].toUpperCase() + t.slice(1)
}

export function GymPaymentsPage() {
  const t = useT()
  const router = useRouter()
  const [range, setRange] = useState<LocalDateRangeParams>(() => presetRange('THIS_MONTH'))
  const [tableData, setTableData] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)
  const [selected, setSelected] = useState<Map<string, any>>(new Map())

  useEffect(() => {
    setSelected(new Map())
  }, [range])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    apiGet<any[]>('/admin/reports/gym-payments', {
      params: { startDate: `${range.dateFrom}T00:00:00`, endDate: `${range.dateTo}T23:59:59` },
    })
      .then((data) => { if (!cancelled) setTableData(data) })
      .catch((err) => console.error('Failed to fetch gym payments', err))
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [range, refreshKey])

  const allOnPage = tableData.length > 0 && tableData.every((row) => selected.has(rowId(row)))
  const someOnPage = tableData.some((row) => selected.has(rowId(row)))

  const toggleAll = () => {
    setSelected((prev) => {
      const next = new Map(prev)
      tableData.forEach((row) => (allOnPage ? next.delete(rowId(row)) : next.set(rowId(row), row)))
      return next
    })
  }

  const toggleOne = (id: string) => {
    const row = tableData.find((item) => rowId(item) === id)
    if (!row) return
    setSelected((prev) => {
      const next = new Map(prev)
      if (next.has(id)) next.delete(id)
      else next.set(id, row)
      return next
    })
  }

  const handleResetHistory = async () => {
    if (!window.confirm('Seçilmiş idman zallarının giriş tarixçəsini sıfırlamaq istədiyinizdən əminsiniz?')) return
    setLoading(true)
    try {
      // Report packageId is the entry-tier badge, not history.package_id (member sub).
      // Backend clears all entrance history for the gym; packageId is ignored.
      const gymIds = [...new Set([...selected.values()].map((item) => item.gymId).filter(Boolean))]
      await Promise.all(gymIds.map((gymId) => apiDelete(`/admin/gyms/${gymId}/packages/0/history`)))
      setSelected(new Map())
      setRefreshKey((prev) => prev + 1)
    } catch (err) {
      console.error('Failed to delete history', err)
      alert('Xəta baş verdi. Giriş tarixçəsi silinə bilmədi.')
      setLoading(false)
    }
  }

  const columns: AdminDataTableColumn<any>[] = useMemo(
    () => [
      {
        id: 'gymName',
        label: t.reports.gymName,
        defaultWidth: 240,
        minWidth: 160,
        maxWidth: 420,
        flex: true,
        render: (row) => <span className="block truncate font-medium">{row.gymName}</span>,
      },
      {
        id: 'qrCount',
        label: t.reports.qrCount,
        defaultWidth: 120,
        minWidth: 90,
        maxWidth: 160,
        skeleton: 'badge',
        render: (row) => (
          <span title={`${row.qrCount} QR giriş`} className="inline-flex h-7 items-center gap-1.5 rounded-[4px] bg-[#e6f8fb] py-0.5 pr-2 pl-0.5 text-[13px] whitespace-nowrap text-[#14234b] dark:bg-[#00dbdb]/10 dark:text-white">
            <span className="flex h-6 min-w-6 items-center justify-center rounded-[3px] bg-white px-1 text-xs font-semibold tabular-nums dark:bg-[#0e2a40]">{row.qrCount}</span>
            <QrCode size={14} aria-hidden className="text-[#007a85] dark:text-[#00dbdb]" />
          </span>
        ),
      },
      {
        id: 'subscription',
        label: t.reports.gymSubscription,
        defaultWidth: 160,
        minWidth: 120,
        maxWidth: 220,
        skeleton: 'badge',
        render: (row) => <SubscriptionBadge type={tier(row.subscription)} />,
      },
      {
        id: 'amount',
        label: t.reports.amount,
        defaultWidth: 140,
        minWidth: 110,
        maxWidth: 180,
        render: (row) => (
          <span className="block truncate font-semibold tabular-nums">{AZN.format(Number(row.baseAmount) || 0)} ₼</span>
        ),
      },
    ],
    [t],
  )

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-foreground">{t.reports.gymPaymentsTitle}</h1>
        <DateFilter range={range} onChange={setRange} />
      </div>

      <AdminDataTable
        storageKey="gym-payments-report"
        columns={columns}
        rows={tableData}
        getRowId={rowId}
        onRowClick={(row) => row.gymId && router.push(`/gyms/${row.gymId}?tab=analitika&from=${range.dateFrom}&to=${range.dateTo}#entries`)}
        isLoading={loading}
        emptyTitle={t.common.noData}
        selection={{
          headerChecked: allOnPage,
          headerIndeterminate: someOnPage && !allOnPage,
          onToggleAll: toggleAll,
          isRowSelected: (id) => selected.has(String(id)),
          onToggleRow: (id) => toggleOne(String(id)),
        }}
        selectedCount={selected.size}
        onClearSelection={() => setSelected(new Map())}
        selectionActions={
          <button type="button" onClick={handleResetHistory} className="fn-control text-red-600">
            <RotateCcw size={15} aria-hidden />
            Giriş tarixçəsini sıfırla
          </button>
        }
      />
    </div>
  )
}
