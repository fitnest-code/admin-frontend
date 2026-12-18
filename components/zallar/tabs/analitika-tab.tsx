'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { cn } from '@/lib/utils'
import { Download, Loader2, Pencil } from 'lucide-react'
import { CancelCircleIcon, CheckmarkCircle02Icon, Money03Icon } from '@hugeicons/core-free-icons'
import { format } from 'date-fns'
import { az } from 'date-fns/locale'
import type { DateRange } from 'react-day-picker'
import { toast } from 'sonner'
import { AdminDataTable, type AdminDataTableColumn } from '@/components/ui/admin-data-table'
import { Calendar } from '@/components/ui/calendar'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { FilterMenu, ListSearch } from '@/components/ui/list-toolbar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { StatCard } from '@/components/ui/stat-card'
import { StatusBadge } from '@/components/ui/status-badge'
import { TablePagination } from '@/components/ui/table-pagination'
import { ConfirmDeleteModal } from '@/components/gyms/modals/confirm-delete-modal'
import { toCsv } from '@/lib/csv'
import { formatAzn, formatYmd, presetRange, type DateRangePreset } from '@/lib/date-range'
import { downloadBlob } from '@/lib/download'
import { useDebouncedValue } from '@/lib/hooks/use-debounced-value'
import { useDeleteGymEntranceHistory, useUpdateGymAnalytics } from '@/lib/query/gym-query'
import { useAuthStore } from '@/lib/store/auth-store'
import {
  getGymEntriesExport,
  useGymEntriesQuery,
  useGymEntriesSummaryQuery,
  type GymEntryRow,
  type GymEntrySort,
  type GymEntryStatus,
} from '@/modules/gyms'

interface AnalitikaTabProps {
  gymId?: string | number
}

const PER_PAGE = 10
// Backend export cap.
const EXPORT_LIMIT = 5000

type RangeChoice = DateRangePreset | 'custom'
const RANGE_OPTIONS: { value: RangeChoice; label: string }[] = [
  { value: 'today', label: 'Bu gün' },
  { value: 'last7', label: 'Son 7 gün' },
  { value: 'thisMonth', label: 'Bu ay' },
  { value: 'lastMonth', label: 'Keçən ay' },
  { value: 'custom', label: 'Xüsusi aralıq…' },
]
const STATUS_OPTIONS: { value: GymEntryStatus; label: string }[] = [
  { value: 'SUCCESSFUL', label: 'Uğurlu' },
  { value: 'UNSUCCESSFUL', label: 'Uğursuz' },
]

// Header click cycles newest/highest first, the opposite, then back to the default (newest first).
const COLUMN_SORT: Record<string, [GymEntrySort, GymEntrySort]> = {
  date: ['date_desc', 'date_asc'],
  amount: ['amount_desc', 'amount_asc'],
}

const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('') || '?'

const formatScanned = (iso: string) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? iso : format(d, 'dd.MM.yyyy HH:mm')
}

export function AnalitikaTab({ gymId }: AnalitikaTabProps) {
  const router = useRouter()

  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState<GymEntryStatus | null>(null)
  const [sort, setSort] = useState<GymEntrySort>('date_desc')
  const [range, setRange] = useState<{ choice: RangeChoice; from: string; to: string } | null>(null)
  const [calendarOpen, setCalendarOpen] = useState(false)
  const [draftRange, setDraftRange] = useState<DateRange | undefined>()
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [exporting, setExporting] = useState(false)

  // Only the system admin (ROLE_ADMIN) may edit analytics overrides or delete entries.
  const userRole = useAuthStore((s) => s.user?.role)?.toUpperCase()
  const isAdmin = userRole === 'ROLE_ADMIN' || userRole === 'ADMIN'

  const debouncedQuery = useDebouncedValue(query.trim())
  const dates = { from: range?.from, to: range?.to }
  const filters = { search: debouncedQuery || undefined, status: status ?? undefined, sort, ...dates }

  const summaryQuery = useGymEntriesSummaryQuery(gymId, dates)
  const entriesQuery = useGymEntriesQuery(gymId, { ...filters, page, pageSize: PER_PAGE })
  const summary = summaryQuery.data
  const rows = entriesQuery.data?.items ?? []
  const total = entriesQuery.data?.total ?? 0
  const hasFilters = Boolean(debouncedQuery || status || range)

  const updateAnalytics = useUpdateGymAnalytics(gymId)
  const deleteEntries = useDeleteGymEntranceHistory(gymId)

  // Selection and paging belong to one result set.
  useEffect(() => {
    setSelected(new Set())
  }, [page, debouncedQuery, status, sort, range])

  const patchFilter = (apply: () => void) => {
    apply()
    setPage(1)
  }

  // Override form (ADMIN only). Backend applies overrides only while no date range is selected.
  const [overrideOpen, setOverrideOpen] = useState(false)
  const [draft, setDraft] = useState({ profit: '', successful: '', failed: '' })
  const openOverride = (open: boolean) => {
    if (open && summary) {
      setDraft({ profit: String(summary.totalProfit), successful: String(summary.successful), failed: String(summary.failed) })
    }
    setOverrideOpen(open)
  }
  const saveOverride = () => {
    const profit = Number(draft.profit)
    const successful = Number(draft.successful)
    const failed = Number(draft.failed)
    if ([draft.profit, draft.successful, draft.failed].some((v) => v.trim() === '') || [profit, successful, failed].some((n) => !Number.isFinite(n) || n < 0)) {
      toast.error('Dəyərlər mənfi olmayan rəqəm olmalıdır')
      return
    }
    updateAnalytics.mutate(
      { totalProfit: profit, successfulScans: Math.round(successful), failedScans: Math.round(failed) },
      {
        onSuccess: () => {
          toast.success('Analitika göstəriciləri yeniləndi')
          setOverrideOpen(false)
        },
        onError: (err) => toast.error(err instanceof Error ? err.message : 'Göstəricilər yenilənmədi'),
      },
    )
  }

  const deleteSelected = () => {
    const ids = Array.from(selected)
    deleteEntries.mutate(ids, {
      onSuccess: () => {
        toast.success(`${ids.length} giriş silindi`)
        setSelected(new Set())
        setConfirmOpen(false)
        // Deleting the last rows of the last page would leave an empty page.
        if (ids.length >= rows.length && page > 1) setPage(page - 1)
      },
      onError: (err) => toast.error(err instanceof Error ? err.message : 'Girişlər silinə bilmədi'),
    })
  }

  async function handleExport() {
    if (!gymId) return
    setExporting(true)
    try {
      const all = await getGymEntriesExport(gymId, filters)
      if (all.length === 0) {
        toast.info('İxrac üçün giriş yoxdur')
        return
      }
      if (all.length >= EXPORT_LIMIT) toast.warning(`Yalnız ilk ${EXPORT_LIMIT} giriş ixrac edildi (cəmi ${total}).`)
      const headers = ['ID', 'İstifadəçi ID', 'Ad Soyad', 'Telefon', 'Tarix', 'Kateqoriya', 'Məbləğ', 'Nəticə', 'Səbəb']
      const body = all.map((e) => [
        e.id,
        e.userId,
        e.fullName,
        e.phone ?? '',
        formatScanned(e.scannedAt),
        e.categoryName ?? '',
        e.amount,
        e.status === 'SUCCESSFUL' ? 'Uğurlu' : 'Uğursuz',
        e.reason ?? '',
      ])
      downloadBlob(`gym-${gymId}-entries_${formatYmd(new Date())}.csv`, '﻿' + toCsv([headers, ...body]), 'text/csv;charset=utf-8;')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'İxrac alınmadı')
    } finally {
      setExporting(false)
    }
  }

  const rangeOptions = useMemo(
    () =>
      RANGE_OPTIONS.map((o) =>
        o.value === 'custom' && range?.choice === 'custom'
          ? { ...o, label: range.from === range.to ? range.from : `${range.from} – ${range.to}` }
          : o,
      ),
    [range],
  )

  function onRangeChange(choice: RangeChoice | null) {
    if (choice === null) return patchFilter(() => setRange(null))
    if (choice === 'custom') {
      setDraftRange(range?.choice === 'custom' ? { from: new Date(range.from), to: new Date(range.to) } : undefined)
      setCalendarOpen(true)
      return
    }
    patchFilter(() => setRange({ choice, ...presetRange(choice) }))
  }

  function applyCustom() {
    if (!draftRange?.from) return
    const from = formatYmd(draftRange.from)
    const to = formatYmd(draftRange.to ?? draftRange.from)
    patchFilter(() => setRange({ choice: 'custom', from, to }))
    setCalendarOpen(false)
  }

  const columns: AdminDataTableColumn<GymEntryRow>[] = useMemo(
    () => [
      {
        id: 'user',
        label: 'İstifadəçi',
        defaultWidth: 240,
        minWidth: 160,
        maxWidth: 420,
        flex: true,
        render: (e) => (
          <span className="flex min-w-0 items-center gap-3">
            {e.photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={e.photoUrl} alt="" className="size-8 shrink-0 rounded-full object-cover" />
            ) : (
              <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#00b4cc]/[0.13] text-[11px] font-semibold text-[#007a85]">
                {initials(e.fullName)}
              </span>
            )}
            <span className="flex min-w-0 flex-col leading-tight">
              <span className="truncate" title={e.fullName}>{e.fullName}</span>
              <span className="text-[11px] text-muted-foreground">ID: {e.userId}</span>
            </span>
          </span>
        ),
      },
      {
        id: 'phone',
        label: 'Telefon',
        defaultWidth: 150,
        minWidth: 110,
        maxWidth: 240,
        render: (e) => e.phone || <span className="text-[#94a3b8]">—</span>,
      },
      {
        id: 'date',
        label: 'Tarix',
        defaultWidth: 150,
        minWidth: 120,
        maxWidth: 220,
        sortable: true,
        render: (e) => <span className="whitespace-nowrap tabular-nums">{formatScanned(e.scannedAt)}</span>,
      },
      {
        id: 'category',
        label: 'Kateqoriya',
        defaultWidth: 150,
        minWidth: 100,
        maxWidth: 260,
        render: (e) => e.categoryName || <span className="text-[#94a3b8]">—</span>,
      },
      {
        id: 'amount',
        label: 'Məbləğ',
        defaultWidth: 120,
        minWidth: 90,
        maxWidth: 200,
        sortable: true,
        render: (e) => <span className="block text-right tabular-nums">{formatAzn(e.amount)}</span>,
      },
      {
        id: 'result',
        label: 'Nəticə',
        defaultWidth: 120,
        minWidth: 100,
        maxWidth: 180,
        render: (e) =>
          e.status === 'SUCCESSFUL' ? <StatusBadge tone="success">Uğurlu</StatusBadge> : <StatusBadge tone="danger">Uğursuz</StatusBadge>,
      },
      {
        id: 'reason',
        label: 'Səbəb',
        defaultWidth: 200,
        minWidth: 120,
        maxWidth: 400,
        flex: true,
        render: (e) =>
          e.reason ? (
            <span className="block truncate" title={e.reason}>{e.reason}</span>
          ) : (
            <span className="text-[#94a3b8]">—</span>
          ),
      },
    ],
    [],
  )

  const sortableColumns = columns.map((column) => {
    const pair = COLUMN_SORT[column.id]
    if (!pair) return column
    const [first, second] = pair
    return {
      ...column,
      sortState: sort === first ? ('desc' as const) : sort === second ? ('asc' as const) : ('none' as const),
      onSort: () => patchFilter(() => setSort(sort === first ? second : sort === second ? 'date_desc' : first)),
    }
  })

  const allOnPage = rows.length > 0 && rows.every((r) => selected.has(r.id))
  const showOverrideNote = Boolean(summary?.overridden) && !range
  const cardLoading = summaryQuery.isLoading
  const toggleStatus = (value: GymEntryStatus) => patchFilter(() => setStatus(status === value ? null : value))

  return (
    <div className="flex flex-col gap-5">
      {/* The tab already names the page; only the override note and edit control sit above the cards. */}
      <div className={cn('flex flex-wrap items-center justify-end gap-3', !showOverrideNote && !isAdmin && 'hidden')}>
        <div className="flex items-center gap-3">
          {showOverrideNote ? <span className="text-xs text-muted-foreground">Əl ilə təyin olunub</span> : null}
          {isAdmin ? (
            <Popover open={overrideOpen} onOpenChange={openOverride}>
              <PopoverTrigger asChild>
                <button type="button" disabled={!summary} className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-[13px] font-medium text-[#476c8c] transition-colors hover:bg-[#011729]/[0.06] disabled:opacity-50">
                  <Pencil size={13} />
                  Düzəliş et
                </button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-72 space-y-3 p-4">
                {range ? (
                  <p className="text-xs text-muted-foreground">Əl ilə dəyərlər yalnız tarix aralığı seçilmədikdə göstərilir.</p>
                ) : null}
                {(
                  [
                    ['profit', 'Ümumi gəlir (AZN)'],
                    ['successful', 'Uğurlu girişlər'],
                    ['failed', 'Uğursuz girişlər'],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="flex flex-col gap-1 text-xs font-medium text-[#476c8c]">
                    {label}
                    <input
                      type="number"
                      min={0}
                      step={key === 'profit' ? '0.01' : '1'}
                      value={draft[key]}
                      onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value }))}
                      className="h-9 rounded-md border border-border bg-card px-3 text-sm text-foreground outline-none focus:border-[#00B4CC]"
                    />
                  </label>
                ))}
                <div className="flex justify-end gap-2 pt-1">
                  <button type="button" onClick={() => setOverrideOpen(false)} className="h-9 cursor-pointer rounded-md px-3 text-[13px] font-medium text-[#476c8c] hover:bg-[#011729]/[0.06]">
                    Ləğv et
                  </button>
                  <button type="button" onClick={saveOverride} disabled={updateAnalytics.isPending} className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-md bg-[#00B4CC] px-4 text-[13px] font-semibold text-white hover:bg-[#008799] disabled:opacity-60">
                    {updateAnalytics.isPending ? <Loader2 size={14} className="animate-spin" /> : null}
                    Yadda saxla
                  </button>
                </div>
              </PopoverContent>
            </Popover>
          ) : null}
        </div>
      </div>

      {cardLoading ? (
        <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-3" role="status" aria-label="Loading">
          {Array.from({ length: 3 }, (_, i) => (
            <span key={i} aria-hidden className="fn-stat is-skeleton">
              <span className="fn-stat-label">
                <span className="fn-skeleton !h-7 !w-7 !rounded-[8px]" />
                <span className="fn-skeleton !w-24" />
              </span>
              <span className="fn-skeleton !h-7 !w-16" />
              <span className="fn-trend"><span className="fn-skeleton !h-full !w-full !rounded-none" /></span>
            </span>
          ))}
        </div>
      ) : (
        <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-3">
          <StatCard
            icon={Money03Icon}
            color="#00b4cc"
            label="Ümumi gəlir"
            value={summary?.totalProfit ?? 0}
            format={formatAzn}
            trend={summary?.trends.profit}
            trendStart={summary?.dateFrom}
          />
          <StatCard
            icon={CheckmarkCircle02Icon}
            color="#30a46c"
            label="Uğurlu girişlər"
            value={summary?.successful ?? 0}
            trend={summary?.trends.successful}
            trendStart={summary?.dateFrom}
            active={status === 'SUCCESSFUL'}
            onClick={() => toggleStatus('SUCCESSFUL')}
          />
          <StatCard
            icon={CancelCircleIcon}
            color="#e5484d"
            label="Uğursuz girişlər"
            value={summary?.failed ?? 0}
            trend={summary?.trends.failed}
            trendStart={summary?.dateFrom}
            active={status === 'UNSUCCESSFUL'}
            onClick={() => toggleStatus('UNSUCCESSFUL')}
          />
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <ListSearch value={query} onChange={(v) => patchFilter(() => setQuery(v))} placeholder="Ad, telefon və ya ID" />
        <FilterMenu label="Nəticə" options={STATUS_OPTIONS} selected={status} onChange={(v) => patchFilter(() => setStatus(v))} />
        <FilterMenu label="Bütün vaxtlar" options={rangeOptions} selected={range?.choice ?? null} onChange={onRangeChange} />
        <button type="button" onClick={handleExport} disabled={exporting} className="fn-control is-lg" aria-label="İxrac et">
          {exporting ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}
          <span>İxrac et</span>
        </button>
      </div>

      <AdminDataTable
        storageKey="gym-entries"
        columns={sortableColumns}
        rows={rows}
        getRowId={(r) => r.id}
        isLoading={entriesQuery.isLoading}
        emptyTitle={hasFilters ? 'Bu filtrlərə uyğun giriş yoxdur' : 'Hələ giriş yoxdur'}
        onRowClick={(r) => router.push(`/customers/${r.userId}`)}
        selectedCount={selected.size}
        selectedLabel={`${selected.size} seçildi`}
        onClearSelection={() => setSelected(new Set())}
        selectionActions={
          isAdmin ? (
            <button type="button" onClick={() => setConfirmOpen(true)} className="fn-control">
              Sil
            </button>
          ) : undefined
        }
        selection={
          isAdmin
            ? {
                headerChecked: allOnPage,
                headerIndeterminate: !allOnPage && rows.some((r) => selected.has(r.id)),
                onToggleAll: () => setSelected(allOnPage ? new Set() : new Set(rows.map((r) => r.id))),
                isRowSelected: (id) => selected.has(Number(id)),
                onToggleRow: (id) =>
                  setSelected((prev) => {
                    const next = new Set(prev)
                    if (!next.delete(Number(id))) next.add(Number(id))
                    return next
                  }),
              }
            : undefined
        }
      />

      {!entriesQuery.isLoading && <TablePagination total={total} page={page} perPage={PER_PAGE} onChange={setPage} />}
      {entriesQuery.isError && <p className="text-sm text-red-500">Girişlər yüklənmədi</p>}

      {confirmOpen ? (
        <ConfirmDeleteModal
          name={`${selected.size} giriş`}
          description="Seçilmiş girişlər silinəcək. Bu əməliyyatı geri qaytarmaq olmaz."
          isLoading={deleteEntries.isPending}
          onConfirm={deleteSelected}
          onCancel={() => setConfirmOpen(false)}
        />
      ) : null}

      <Dialog open={calendarOpen} onOpenChange={setCalendarOpen}>
        <DialogContent className="w-fit max-w-[95vw] gap-3 p-4">
          <DialogTitle className="text-sm font-semibold">Tarix aralığı</DialogTitle>
          <Calendar mode="range" numberOfMonths={1} locale={az} selected={draftRange} onSelect={setDraftRange} defaultMonth={draftRange?.from} />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCalendarOpen(false)} className="h-9 cursor-pointer rounded-md px-3 text-[13px] font-medium text-[#476c8c] hover:bg-[#011729]/[0.06]">
              Ləğv et
            </button>
            <button type="button" onClick={applyCustom} disabled={!draftRange?.from} className="h-9 cursor-pointer rounded-md bg-[#00B4CC] px-4 text-[13px] font-semibold text-white hover:bg-[#008799] disabled:opacity-50">
              Tətbiq et
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
