'use client'

import { useI18nStore, useT } from '@/lib/i18n'
import { PlanBadge } from '@/components/subscriptions/plan-face'
import { monthsLabel } from './customer-list-constants'
import { DurationChip } from './duration-chip'
import type { CustomerListItem } from '@/modules/customers'
import { AdminDataTable, type AdminDataTableColumn } from '@/components/ui/admin-data-table'
import {
  CUSTOMER_STATUS_TONE,
  getCustomerStatusLabel,
  getSubscriptionStatusLabel,
  normalizeCustomerStatus,
  normalizeSubscriptionStatus,
  type CustomerSortValue,
} from './customer-list-utils'
import { StatusBadge, type StatusTone } from '@/components/ui/status-badge'
import { TablePagination } from '@/components/ui/table-pagination'

type ColumnId = 'id' | 'name' | 'phone' | 'email' | 'status' | 'package' | 'duration' | 'subscription'

/** Column header click cycles these API sort pairs (server-paginated). */
const COLUMN_SORT: Partial<Record<ColumnId, [CustomerSortValue, CustomerSortValue]>> = {
  id: ['registrationDate_desc', 'registrationDate_asc'],
  name: ['name_asc', 'name_desc'],
  subscription: ['finishDate_asc', 'finishDate_desc'],
}

function sortStateFor(
  columnId: ColumnId,
  sortBy: CustomerSortValue | null,
): 'asc' | 'desc' | 'none' {
  const pair = COLUMN_SORT[columnId]
  if (!pair || !sortBy) return 'none'
  if (sortBy === pair[0] || sortBy === pair[1]) {
    return sortBy.includes('_asc') ? 'asc' : 'desc'
  }
  return 'none'
}

const SUBSCRIPTION_TONE: Partial<Record<string, StatusTone>> = {
  active: 'success',
  last7days: 'warning',
  frozen: 'info',
  expired: 'danger',
}

export function CustomerTable({
  customers,
  isLoading,
  selected,
  onToggleAll,
  onToggleOne,
  onView,
  isSelectingAll = false,
  sortBy = null,
  onSortChange,
  selectionActions,
  onClearSelection,
}: {
  customers: CustomerListItem[]
  isLoading: boolean
  selected: Set<number>
  onToggleAll: () => void
  onToggleOne: (id: number) => void
  onView: (id: number) => void
  isSelectingAll?: boolean
  sortBy?: CustomerSortValue | null
  onSortChange?: (value: CustomerSortValue | null) => void
  selectionActions?: React.ReactNode
  onClearSelection?: () => void
}) {
  const t = useT()
  const locale = useI18nStore((state) => state.locale)
  const allOnPage = customers.length > 0 && customers.every((customer) => selected.has(customer.id))
  const someOnPage = customers.some((customer) => selected.has(customer.id))

  function cycleSort(columnId: ColumnId) {
    if (!onSortChange) return
    const pair = COLUMN_SORT[columnId]
    if (!pair) return
    const [first, second] = pair
    if (sortBy === first) onSortChange(second)
    else if (sortBy === second) onSortChange(null)
    else onSortChange(first)
  }

  const columns: AdminDataTableColumn<CustomerListItem>[] = [
    {
      id: 'id',
      label: t.lists.colId,
      defaultWidth: 88,
      minWidth: 56,
      maxWidth: 160,
      sortable: true,
      sortState: sortStateFor('id', sortBy),
      onSort: () => cycleSort('id'),
      render: (row) => <span className="block truncate tabular-nums">{row.id}</span>,
    },
    {
      id: 'name',
      label: t.lists.colName,
      defaultWidth: 200,
      minWidth: 120,
      maxWidth: 420,
      flex: true,
      sortable: true,
      sortState: sortStateFor('name', sortBy),
      onSort: () => cycleSort('name'),
      render: (row) => <span className="block truncate">{row.fullName}</span>,
    },
    {
      id: 'phone',
      label: t.lists.colPhone,
      defaultWidth: 160,
      minWidth: 110,
      maxWidth: 280,
      render: (row) => <span className="block truncate">{row.phoneNumber}</span>,
    },
    {
      id: 'email',
      label: t.lists.colEmail,
      defaultWidth: 220,
      minWidth: 140,
      maxWidth: 420,
      flex: true,
      render: (row) => <span className="block truncate">{row.email}</span>,
    },
    {
      id: 'status',
      label: t.lists.colStatus,
      defaultWidth: 180,
      minWidth: 120,
      maxWidth: 320,
      render: (row) => {
        const status = normalizeCustomerStatus(row.userStatus)
        const badgeText = getCustomerStatusLabel(status, t.lists)
        return (
          <StatusBadge tone={CUSTOMER_STATUS_TONE[status]} title={badgeText}>
            {badgeText}
          </StatusBadge>
        )
      },
    },
    {
      id: 'package',
      label: t.lists.colPackage,
      defaultWidth: 130,
      minWidth: 110,
      maxWidth: 200,
      render: (row) => {
        if (!row.packageName) return <span className="text-[#94a3b8]">—</span>
        // An ended plan stays visible but faded; the subscription column says why.
        const current = ['active', 'frozen', 'last7days'].includes(normalizeSubscriptionStatus(row.subscriptionStatus))
        return <PlanBadge id={row.packageId ?? ''} name={row.packageName} muted={!current} />
      },
    },
    {
      id: 'duration',
      label: t.lists.filterDuration,
      defaultWidth: 110,
      minWidth: 90,
      maxWidth: 160,
      render: (row) =>
        row.durationMonths ? (
          <DurationChip months={row.durationMonths} label={monthsLabel(row.durationMonths, t.lists, locale)} />
        ) : (
          <span className="text-[#94a3b8]">—</span>
        ),
    },
    {
      id: 'subscription',
      label: t.lists.colSubscription,
      defaultWidth: 140,
      minWidth: 110,
      maxWidth: 280,
      sortable: true,
      sortState: sortStateFor('subscription', sortBy),
      onSort: () => cycleSort('subscription'),
      render: (row) => {
        const subscriptionStatus = normalizeSubscriptionStatus(row.subscriptionStatus)
        return (
          <StatusBadge tone={SUBSCRIPTION_TONE[subscriptionStatus] ?? 'neutral'}>
            {getSubscriptionStatusLabel(subscriptionStatus, t.lists)}
          </StatusBadge>
        )
      },
    },
  ]

  return (
    <AdminDataTable
      storageKey="customers"
      columns={columns}
      rows={customers}
      getRowId={(row) => row.id}
      isLoading={isLoading}
      emptyTitle={t.lists.customersEmpty}
      emptyDescription={t.lists.customersEmptyDesc}
      onRowClick={(row) => onView(row.id)}
      selectedCount={selected.size}
      selectionActions={selectionActions}
      onClearSelection={onClearSelection}
      selection={{
        headerChecked: allOnPage,
        headerIndeterminate: someOnPage && !allOnPage,
        onToggleAll,
        isSelectingAll,
        isRowSelected: (id) => selected.has(Number(id)),
        onToggleRow: (id) => onToggleOne(Number(id)),
      }}
    />
  )
}

export function CustomerPagination(props: React.ComponentProps<typeof TablePagination>) {
  return <TablePagination {...props} />
}
