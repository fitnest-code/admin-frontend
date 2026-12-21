'use client'

import { useMemo, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  Alert02Icon,
  CancelCircleIcon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  HourglassIcon,
  SparklesIcon,
  UnavailableIcon,
  Undo03Icon,
} from '@hugeicons/core-free-icons'
import type { IconSvgElement } from '@hugeicons/react'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { useDebouncedValue } from '@/lib/hooks/use-debounced-value'
import { toCsv } from '@/lib/csv'
import { downloadBlob } from '@/lib/download'
import { AdminDataTable, type AdminDataTableColumn } from '@/components/ui/admin-data-table'
import { ListSearch, MultiFilterMenu } from '@/components/ui/list-toolbar'
import { StatCard } from '@/components/ui/stat-card'
import { StatusBadge } from '@/components/ui/status-badge'
import { DateTimeCell } from '@/components/ui/date-time-cell'
import { TablePagination } from '@/components/ui/table-pagination'
import { formatMoney } from '@/components/dashboard/format'
import { PlanBadge } from '@/components/subscriptions/plan-face'
import { DateFilterDropdown, type DateFilter } from '@/components/partners/partner-applications-list'
import { formatDateTime } from '@/components/bol-ode/bol-ode-detail'
import {
  ABB_STATUSES,
  ABB_STATUS_TONE,
  abbDateRange,
  useAbbBnplCountsQuery,
  useAbbBnplListQuery,
  type AbbBnplListItem,
  type AbbStatus,
} from '@/modules/abb-bnpl'

const STATUS_CARD: Record<AbbStatus, { icon: IconSvgElement; color: string }> = {
  INIT: { icon: SparklesIcon, color: '#3e63dd' },
  IN_PROGRESS: { icon: HourglassIcon, color: '#f5a524' },
  COMPLETED: { icon: CheckmarkCircle02Icon, color: '#30a46c' },
  REJECTED: { icon: CancelCircleIcon, color: '#e5484d' },
  EXPIRED: { icon: Clock01Icon, color: '#8b8d98' },
  CANCELLED: { icon: UnavailableIcon, color: '#8b8d98' },
  CLOSED: { icon: UnavailableIcon, color: '#8b8d98' },
  FAILED: { icon: Alert02Icon, color: '#e5484d' },
  REVERSED: { icon: Undo03Icon, color: '#8b8d98' },
}

export function AbbBnplList() {
  const t = useT().abbBnpl
  const router = useRouter()
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(20)
  const [q, setQ] = useState('')
  const search = useDebouncedValue(q.trim())
  const [status, setStatus] = useState<AbbStatus[]>([])
  const [dateFilter, setDateFilter] = useState<DateFilter>(null)
  const [customFrom, setCustomFrom] = useState('')
  const [customTo, setCustomTo] = useState('')
  // Kept across pages, so an export can gather rows from several pages.
  const [selected, setSelected] = useState<Map<string, AbbBnplListItem>>(new Map())

  const counts = useAbbBnplCountsQuery()
  const params = useMemo(
    () => ({
      // Spring pages are 0-based.
      page: page - 1,
      size: perPage,
      q: search || undefined,
      status: status.length ? status : undefined,
      ...abbDateRange(dateFilter, customFrom, customTo),
    }),
    [page, perPage, search, status, dateFilter, customFrom, customTo],
  )
  const { data, isLoading, isError } = useAbbBnplListQuery(params)
  const rows = data?.content ?? []

  // A new filter starts from the first page.
  const filter = <T,>(set: (value: T) => void) => (value: T) => {
    set(value)
    setPage(1)
  }

  const allOnPage = rows.length > 0 && rows.every((row) => selected.has(row.reference))
  const someOnPage = rows.some((row) => selected.has(row.reference))
  function toggleAll() {
    setSelected((prev) => {
      const next = new Map(prev)
      rows.forEach((row) => (allOnPage ? next.delete(row.reference) : next.set(row.reference, row)))
      return next
    })
  }
  function toggleOne(reference: string) {
    setSelected((prev) => {
      const next = new Map(prev)
      const row = rows.find((r) => r.reference === reference)
      if (next.has(reference)) next.delete(reference)
      else if (row) next.set(reference, row)
      return next
    })
  }
  function exportSelected() {
    const csv = toCsv([
      [t.colReference, t.colOrder, t.colDate, t.colCustomer, t.colPhone, t.colPackage, t.colAmount, t.colTerm, t.colStatus],
      ...[...selected.values()].map((row) => [
        row.reference,
        row.abbOrderId ?? '',
        formatDateTime(row.createdAt),
        row.customerName ?? '',
        row.phone ?? '',
        row.packageName ? `${row.packageName}${row.planDurationMonths ? ` · ${row.planDurationMonths} ${t.months}` : ''}` : '',
        `${row.amount.toFixed(2)} ${row.currency}`,
        row.term ?? '',
        t.status[row.abbStatus] ?? row.abbStatus,
      ]),
    ])
    downloadBlob(`abb-bnpl-${new Date().toISOString().slice(0, 10)}.csv`, csv, 'text/csv;charset=utf-8')
  }

  const columns: AdminDataTableColumn<AbbBnplListItem>[] = useMemo(
    () => [
      {
        id: 'reference',
        label: t.colReference,
        defaultWidth: 200,
        minWidth: 140,
        render: (row) => <span className="font-mono text-[12.5px] font-semibold text-foreground">{row.reference}</span>,
      },
      {
        id: 'abbOrderId',
        label: t.colOrder,
        defaultWidth: 150,
        minWidth: 110,
        render: (row) => <span className="font-mono text-[12.5px] tabular-nums">{row.abbOrderId || '—'}</span>,
      },
      {
        id: 'createdAt',
        label: t.colDate,
        defaultWidth: 150,
        minWidth: 120,
        render: (row) => <DateTimeCell text={formatDateTime(row.createdAt)} />,
      },
      {
        id: 'customer',
        label: t.colCustomer,
        defaultWidth: 170,
        minWidth: 120,
        render: (row) =>
          row.customerId != null ? (
            <Link
              href={`/customers/${row.customerId}`}
              onClick={(e) => e.stopPropagation()}
              className="font-medium text-foreground hover:text-[#007a85] hover:underline"
            >
              {row.customerName || `#${row.customerId}`}
            </Link>
          ) : (
            row.customerName || '—'
          ),
      },
      {
        id: 'phone',
        label: t.colPhone,
        defaultWidth: 150,
        minWidth: 120,
        render: (row) => <span className="tabular-nums">{row.phone || '—'}</span>,
      },
      {
        id: 'package',
        label: t.colPackage,
        defaultWidth: 190,
        minWidth: 140,
        render: (row) =>
          row.packageName ? (
            <PlanBadge
              id={row.reference}
              name={row.packageName}
              months={row.planDurationMonths ?? undefined}
              monthsLabel={`${row.planDurationMonths} ${t.months}`}
            />
          ) : (
            '—'
          ),
      },
      {
        id: 'amount',
        label: t.colAmount,
        defaultWidth: 110,
        minWidth: 90,
        render: (row) => <span className="font-medium tabular-nums">{formatMoney(row.amount)}</span>,
      },
      {
        id: 'term',
        label: t.colTerm,
        defaultWidth: 120,
        minWidth: 100,
        render: (row) => (row.term == null ? '—' : <span className="tabular-nums">{row.term} {t.months}</span>),
      },
      {
        id: 'status',
        label: t.colStatus,
        defaultWidth: 170,
        minWidth: 140,
        render: (row) => (
          <div className="flex flex-col items-start gap-1">
            <StatusBadge tone={ABB_STATUS_TONE[row.abbStatus] ?? 'neutral'}>{t.status[row.abbStatus] ?? row.abbStatus}</StatusBadge>
            {row.partialReverseCount > 0 ? (
              <span className="text-xs text-muted-foreground">{t.partialReversed}</span>
            ) : null}
          </div>
        ),
      },
    ],
    [t],
  )

  const dateOptions = useMemo(
    () => [
      { value: 'today' as const, label: t.dateToday },
      { value: '7' as const, label: t.date7 },
      { value: '30' as const, label: t.date30 },
      { value: 'custom' as const, label: t.dateCustom },
    ],
    [t],
  )
  const hasFilters = Boolean(search || status.length || dateFilter)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-foreground">{t.title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t.subtitle}</p>
        </div>
        <span className="rounded-full bg-muted px-3 py-1 text-sm font-medium text-muted-foreground tabular-nums">
          {t.count.replace('{n}', String(data?.totalElements ?? '—'))}
        </span>
      </div>

      {/* A card per ABB status; a click filters by it. */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5 2xl:grid-cols-9">
        {ABB_STATUSES.map((s) =>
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
              label={t.status[s]}
              value={counts.data?.byStatus[s] ?? 0}
              active={status.includes(s)}
              onClick={() => filter(setStatus)(status.includes(s) ? status.filter((v) => v !== s) : [...status, s])}
            />
          ),
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <ListSearch value={q} onChange={filter(setQ)} placeholder={t.searchPlaceholder} />
        <MultiFilterMenu
          label={t.colStatus}
          options={ABB_STATUSES.map((s) => ({ value: s, label: t.status[s] }))}
          selected={status}
          onChange={filter(setStatus)}
        />
        <DateFilterDropdown
          label={t.dateAll}
          value={dateFilter}
          onChange={filter(setDateFilter)}
          customFrom={customFrom}
          customTo={customTo}
          onCustomFromChange={filter(setCustomFrom)}
          onCustomToChange={filter(setCustomTo)}
          options={dateOptions}
          fromLabel={t.dateFrom}
          toLabel={t.dateTo}
        />
      </div>

      {isError ? (
        <div className="rounded-lg border border-[#FECDCA] bg-[#FFFBFA] p-4 text-sm text-[#B42318]">{t.error}</div>
      ) : null}

      <AdminDataTable
        storageKey="abb-bnpl-list-v1"
        columns={columns}
        rows={rows}
        getRowId={(row) => row.reference}
        isLoading={isLoading}
        emptyTitle={hasFilters ? t.emptyFiltered : t.empty}
        emptyDescription={t.emptyDesc}
        onRowClick={(row) => router.push(`/odenisler/abb-bol-ode/${encodeURIComponent(row.reference)}`)}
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
          isRowSelected: (id) => selected.has(String(id)),
          onToggleRow: (id) => toggleOne(String(id)),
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
