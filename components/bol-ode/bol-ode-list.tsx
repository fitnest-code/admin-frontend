'use client'

import { TablePagination } from '@/components/ui/table-pagination'
import { useMemo, useState } from 'react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import {
  CancelCircleIcon,
  CheckmarkCircle02Icon,
  HourglassIcon,
  SparklesIcon,
  UnavailableIcon,
  ViewIcon,
} from '@hugeicons/core-free-icons'
import type { IconSvgElement } from '@hugeicons/react'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { useDebouncedValue } from '@/lib/hooks/use-debounced-value'
import { toCsv } from '@/lib/csv'
import { downloadBlob } from '@/lib/download'
import { AdminDataTable, type AdminDataTableColumn } from '@/components/ui/admin-data-table'
import { FilterMenu, ListSearch } from '@/components/ui/list-toolbar'
import { StatCard } from '@/components/ui/stat-card'
import { Customer } from '@/components/dashboard/lists/list-page'
import { formatMoney } from '@/components/dashboard/format'
import { PlanBadge } from '@/components/subscriptions/plan-face'
import { DateTimeCell } from '@/components/ui/date-time-cell'
import {
  BOL_ODE_STATUSES,
  BOL_ODE_WAITING_STATUSES,
  useBolOdeAdminsQuery,
  useBolOdeCountsQuery,
  useBolOdeListQuery,
  type BolOdeListItem,
  type BolOdeStatus,
} from '@/modules/bol-ode'
import { StatusBadge, type StatusTone } from '@/components/ui/status-badge'

/** Each status's card: icon and colour (the badge tones' hues). */
const STATUS_CARD: Record<BolOdeStatus, { icon: IconSvgElement; color: string }> = {
  NEW: { icon: SparklesIcon, color: '#3e63dd' },
  PENDING: { icon: HourglassIcon, color: '#f5a524' },
  IN_REVIEW: { icon: ViewIcon, color: '#8e4ec6' },
  APPROVED: { icon: CheckmarkCircle02Icon, color: '#30a46c' },
  DECLINED: { icon: CancelCircleIcon, color: '#e5484d' },
  CANCELLED: { icon: UnavailableIcon, color: '#8b8d98' },
}

export const BOL_ODE_STATUS_TONE: Record<BolOdeStatus, StatusTone> = {
  NEW: 'info',
  PENDING: 'warning',
  IN_REVIEW: 'violet',
  APPROVED: 'success',
  DECLINED: 'danger',
  CANCELLED: 'neutral',
}

export function statusLabel(t: ReturnType<typeof useT>['bolOde'], status: BolOdeStatus) {
  switch (status) {
    case 'NEW':
      return t.statusNew
    case 'PENDING':
      return t.statusPending
    case 'IN_REVIEW':
      return t.statusInReview
    case 'APPROVED':
      return t.statusApproved
    case 'DECLINED':
      return t.statusDeclined
    case 'CANCELLED':
      return t.statusCancelled
    default:
      return status
  }
}

function formatDateTime(value: string | null | undefined) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('az-AZ', {
    timeZone: 'Asia/Baku',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

function waitLabel(seconds: number | null | undefined, template: string) {
  if (seconds == null || seconds <= 0) return null
  const minutes = Math.max(1, Math.ceil(seconds / 60))
  return template.replace('{n}', String(minutes))
}

export function BolOdeList() {
  const t = useT().bolOde
  const router = useRouter()
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(20)
  const [q, setQ] = useState('')
  const search = useDebouncedValue(q.trim())
  const [status, setStatus] = useState<BolOdeStatus | null>(null)
  const [assignee, setAssignee] = useState<number | null>(null)
  // Kept across pages, so an export can gather rows from several pages.
  const [selected, setSelected] = useState<Map<number, BolOdeListItem>>(new Map())

  const adminsQuery = useBolOdeAdminsQuery()
  const admins = adminsQuery.data?.admins
  const counts = useBolOdeCountsQuery()
  const params = useMemo(
    () => ({
      // Spring pages are 0-based.
      page: page - 1,
      size: perPage,
      q: search || undefined,
      status: status ?? undefined,
      assignedAdminUserId: assignee ?? undefined,
    }),
    [page, perPage, search, status, assignee],
  )
  const { data, isLoading, isError } = useBolOdeListQuery(params)
  const rows = data?.content ?? []

  // A new filter starts from the first page.
  const filter = <T,>(set: (value: T) => void) => (value: T) => {
    set(value)
    setPage(1)
  }
  const adminName = (id: number | null) =>
    id == null ? t.unassigned : (admins?.find((a) => a.id === id)?.fullName ?? `#${id}`)

  const allOnPage = rows.length > 0 && rows.every((row) => selected.has(row.id))
  const someOnPage = rows.some((row) => selected.has(row.id))
  function toggleAll() {
    setSelected((prev) => {
      const next = new Map(prev)
      rows.forEach((row) => (allOnPage ? next.delete(row.id) : next.set(row.id, row)))
      return next
    })
  }
  function toggleOne(id: number) {
    setSelected((prev) => {
      const next = new Map(prev)
      const row = rows.find((r) => r.id === id)
      if (next.has(id)) next.delete(id)
      else if (row) next.set(id, row)
      return next
    })
  }
  function exportSelected() {
    const csv = toCsv([
      [t.colId, t.colCreated, t.colCustomer, t.colPhone, t.packageName, t.duration, t.amount, t.colStatus, t.colAssignee],
      ...[...selected.values()].map((row) => [
        row.displayId,
        formatDateTime(row.createdAt),
        row.customerName ?? '',
        row.contactPhone ?? '',
        row.packageName ?? '',
        row.durationMonths ?? '',
        row.finalAmount == null ? '' : row.finalAmount.toFixed(2),
        statusLabel(t, row.status),
        row.assignedAdminUserId == null ? '' : adminName(row.assignedAdminUserId),
      ]),
    ])
    downloadBlob(`bol-ode-${new Date().toISOString().slice(0, 10)}.csv`, csv, 'text/csv;charset=utf-8')
  }

  const columns: AdminDataTableColumn<BolOdeListItem>[] = useMemo(
    () => [
      {
        id: 'displayId',
        label: t.colId,
        defaultWidth: 110,
        minWidth: 90,
        render: (row) => <span className="font-semibold text-foreground">{row.displayId}</span>,
      },
      {
        id: 'createdAt',
        label: t.colCreated,
        defaultWidth: 150,
        minWidth: 120,
        render: (row) => <DateTimeCell text={formatDateTime(row.createdAt)} />,
      },
      {
        id: 'customer',
        label: t.colCustomer,
        defaultWidth: 200,
        minWidth: 170,
        render: (row) =>
          row.userId == null ? '—' : <Customer id={row.userId} name={row.customerName || t.colCustomer} title={t.openProfile} />,
      },
      {
        id: 'packageName',
        label: t.packageName,
        defaultWidth: 170,
        minWidth: 140,
        render: (row) =>
          row.packageName ? (
            // The plan's metal chip with its length inside.
            <PlanBadge
              id={row.id}
              name={row.packageName}
              months={row.durationMonths ?? undefined}
              monthsLabel={`${row.durationMonths} ${t.months}`}
            />
          ) : (
            '—'
          ),
      },
      {
        id: 'finalAmount',
        label: t.amount,
        defaultWidth: 110,
        minWidth: 90,
        render: (row) => (row.finalAmount == null ? '—' : <span className="font-medium tabular-nums">{formatMoney(row.finalAmount)}</span>),
      },
      {
        id: 'status',
        label: t.colStatus,
        defaultWidth: 170,
        minWidth: 140,
        render: (row) => {
          const wait = BOL_ODE_WAITING_STATUSES.includes(row.status) && waitLabel(row.waitRemainingSeconds, t.minutesLeft)
          return (
            <div className="flex flex-col items-start gap-1">
              <StatusBadge tone={BOL_ODE_STATUS_TONE[row.status]}>{statusLabel(t, row.status)}</StatusBadge>
              {wait ? <span className="text-xs text-muted-foreground">{wait}</span> : null}
            </div>
          )
        },
      },
      {
        id: 'assignee',
        label: t.colAssignee,
        defaultWidth: 210,
        minWidth: 170,
        render: (row) =>
          row.assignedAdminUserId == null ? (
            t.unassigned
          ) : (
            <Customer id={row.assignedAdminUserId} name={adminName(row.assignedAdminUserId)} href={`/admins/${row.assignedAdminUserId}`} title={t.openProfile} />
          ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, admins],
  )

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-foreground">{t.title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t.subtitle}</p>
        </div>
        {/* The total; a click clears the status filter. */}
        <button
          type="button"
          aria-pressed={status === null}
          onClick={() => filter(setStatus)(null)}
          className={cn(
            'rounded-lg px-3 py-1 text-sm font-medium transition-colors',
            status === null ? 'bg-[#00b4cc]/12 text-[#007f91]' : 'bg-muted text-muted-foreground hover:text-foreground',
          )}
        >
          {t.statTotal}: <span className="font-bold tabular-nums">{counts.data?.total ?? '—'}</span>
        </button>
      </div>

      {/* A card per status (six: one row on wide screens, two full rows below): its count; a click filters by it. */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6">
        {BOL_ODE_STATUSES.map((s) =>
          counts.isLoading ? (
            <span key={s} aria-hidden className="fn-stat is-skeleton">
              <span className="fn-stat-label">
                <span className="fn-skeleton !h-7 !w-7 !rounded-[8px]" />
                <span className="fn-skeleton !w-24" />
              </span>
              <span className="fn-skeleton !h-7 !w-16" />
            </span>
          ) : (
            <StatCard
              key={s}
              icon={STATUS_CARD[s].icon}
              color={STATUS_CARD[s].color}
              label={statusLabel(t, s)}
              value={counts.data?.byStatus[s] ?? 0}
              active={status === s}
              onClick={() => filter(setStatus)(status === s ? null : s)}
            />
          ),
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <ListSearch value={q} onChange={filter(setQ)} placeholder={t.searchPlaceholder} />
        <FilterMenu
          label={t.colStatus}
          options={BOL_ODE_STATUSES.map((s) => ({ value: s, label: statusLabel(t, s) }))}
          selected={status}
          onChange={filter(setStatus)}
        />
        <FilterMenu
          label={t.colAssignee}
          options={(admins ?? []).map((a) => ({ value: a.id, label: a.fullName || `#${a.id}` }))}
          selected={assignee}
          onChange={filter(setAssignee)}
        />
      </div>

      {isError ? (
        <div className="rounded-lg border border-[#FECDCA] bg-[#FFFBFA] p-4 text-sm text-[#B42318]">{t.error}</div>
      ) : null}

      <AdminDataTable
        storageKey="bol-ode-list-v3"
        columns={columns}
        rows={rows}
        getRowId={(row) => row.id}
        isLoading={isLoading}
        emptyTitle={t.empty}
        emptyDescription={t.emptyDesc}
        onRowClick={(row) => router.push(`/odenisler/birbank-bol-ode/${row.id}`)}
        selectedCount={selected.size}
        onClearSelection={() => setSelected(new Map())}
        selectionActions={
          <button type="button" onClick={exportSelected} className="fn-control">
            <Image src="/export-icon.svg" width={15} height={15} alt="" />
            <span>Export</span>
          </button>
        }
        selection={{
          headerChecked: allOnPage,
          headerIndeterminate: someOnPage && !allOnPage,
          onToggleAll: toggleAll,
          isRowSelected: (id) => selected.has(Number(id)),
          onToggleRow: (id) => toggleOne(Number(id)),
        }}
      />

      <TablePagination
        total={data?.totalElements ?? 0}
        page={page}
        perPage={perPage}
        onChange={setPage}
        onPerPageChange={(n) => {
          setPerPage(n)
          setPage(1)
        }}
      />
    </div>
  )
}
