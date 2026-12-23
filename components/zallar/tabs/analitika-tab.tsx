'use client'

import { useEffect, useMemo, useState } from 'react'
import { DateTimeCell } from '@/components/ui/date-time-cell'
import { useRouter, useSearchParams } from 'next/navigation'
import { cn } from '@/lib/utils'
import { Download, Loader2, Pencil, UserRound } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { format } from 'date-fns'
import { az } from 'date-fns/locale'
import type { DateRange } from 'react-day-picker'
import { toast } from 'sonner'
import { AdminDataTable, type AdminDataTableColumn } from '@/components/ui/admin-data-table'
import { Calendar } from '@/components/ui/calendar'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { FilterMenu, ListSearch } from '@/components/ui/list-toolbar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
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

const PAYMENT_LABELS: Record<string, string> = {
  SINGLE: 'Birdəfəlik',
  HOME: 'Birdəfəlik (əsas zal)',
  MONTHLY: 'Aylıq (əsas zal)',
}

// Codes the entrance flow stores in `reason`; anything else is already readable text.
const REASON_LABELS: Record<string, string> = {
  ALREADY_SCANNED_TODAY: 'Bu gün artıq giriş edib',
  OUTSIDE_HOURS: 'İş saatlarından kənar',
  TIER: 'Paket bu zala uyğun deyil',
  TIER_NOT_ALLOWED_AT_THIS_TIME: 'Paket bu saatda keçərli deyil',
  CONFIRMATION_REQUIRED: 'Təsdiq gözlənilir',
  HOME_GYM_CONFIRMATION_REQUIRED: 'Təsdiq gözlənilir',
  NO_ACTIVE_SUBSCRIPTION: 'Aktiv abunəlik yoxdur',
  SUBSCRIPTION_FROZEN: 'Abunəlik dondurulub',
  TOO_FAR_FROM_GYM: 'Zaldan uzaqdır',
  LOCATION_REQUIRED: 'Məkan məlumatı yoxdur',
  VISIT_LIMIT_EXCEEDED: 'Giriş limiti bitib',
  INVALID_QR_CODE: 'QR kod yanlışdır',
  PRICE_NOT_CONFIGURED: 'Qiymət təyin edilməyib',
  CATEGORY_PRICE_NOT_CONFIGURED: 'Qiymət təyin edilməyib',
  CATEGORY_ID_REQUIRED: 'Kateqoriya seçilməyib',
  GYM_NOT_SUPPORTED: 'Zal dəstəklənmir',
  CHECKIN_FAILED: 'Giriş alınmadı',
  CHECKIN_REJECTED: 'Giriş rədd edildi',
  CHECKIN_UNAVAILABLE: 'Giriş alınmadı',
}
export const reasonLabel = (reason: string | null) => (reason ? REASON_LABELS[reason] ?? reason : '')

const SUCCESS_COLOR = '#00B4CC'
const FAILED_COLOR = '#F3A6A8'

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
  const searchParams = useSearchParams()
  // Opened from another report (?from=&to=, YYYY-MM-DD): start on that period.
  const [range, setRange] = useState<{ choice: RangeChoice; from: string; to: string } | null>(() => {
    const from = searchParams.get('from')
    const to = searchParams.get('to')
    return from && to && /^\d{4}-\d{2}-\d{2}$/.test(from) && /^\d{4}-\d{2}-\d{2}$/.test(to) ? { choice: 'custom', from, to } : null
  })
  const [calendarOpen, setCalendarOpen] = useState(false)
  const [draftRange, setDraftRange] = useState<DateRange | undefined>()
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [exporting, setExporting] = useState(false)

  // Platform admins (anyone who is not gym staff, the same rule as the sidebar) may edit overrides and delete entries.
  const userRole = useAuthStore((s) => s.user?.role)?.toUpperCase().replace(/^ROLE_/, '')
  const isAdmin = Boolean(userRole) && userRole !== 'GYM_SUPER_ADMIN' && userRole !== 'GYM_ADMIN'

  const debouncedQuery = useDebouncedValue(query.trim())
  const dates = { from: range?.from, to: range?.to }
  const filters = { search: debouncedQuery || undefined, status: status ?? undefined, sort, ...dates }

  const summaryQuery = useGymEntriesSummaryQuery(gymId, dates)
  const entriesQuery = useGymEntriesQuery(gymId, { ...filters, page, pageSize: PER_PAGE })
  const summary = summaryQuery.data
  const rows = entriesQuery.data?.items ?? []
  const total = entriesQuery.data?.total ?? 0
  const hasFilters = Boolean(debouncedQuery || status || range)

  // #entries in the link: jump past the cards to the entries list.
  useEffect(() => {
    if (window.location.hash === '#entries') document.getElementById('entries')?.scrollIntoView({ block: 'start' })
  }, [])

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
      const headers = ['ID', 'İstifadəçi ID', 'Ad Soyad', 'Telefon', 'Tarix', 'Kateqoriya', 'Ödəniş növü', 'Məbləğ', 'Nəticə', 'Səbəb']
      const body = all.map((e) => [
        e.id,
        e.userId,
        e.fullName,
        e.phone ?? '',
        formatScanned(e.scannedAt),
        e.categoryName ?? '',
        PAYMENT_LABELS[e.paymentType ?? ''] ?? '',
        e.amount,
        e.status === 'SUCCESSFUL' ? 'Uğurlu' : 'Uğursuz',
        reasonLabel(e.reason),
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
        id: 'id',
        label: 'ID',
        defaultWidth: 90,
        minWidth: 64,
        maxWidth: 140,
        render: (e) => <span className="tabular-nums text-[#64748b]">{e.id}</span>,
      },
      {
        id: 'user',
        label: 'İstifadəçi',
        defaultWidth: 240,
        minWidth: 160,
        maxWidth: 420,
        render: (e) => (
          <span className="flex min-w-0 items-center gap-3">
            {e.photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={e.photoUrl} alt="" className="size-8 shrink-0 rounded-full object-cover" />
            ) : (
              <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-[6px] bg-[#00b4cc]/12 text-xs font-semibold text-[#008799]">
                {/^İstifadəçi #\d+$/.test(e.fullName) ? <UserRound size={15} /> : initials(e.fullName)}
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
        render: (e) => <DateTimeCell text={formatScanned(e.scannedAt)} />,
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
        id: 'paymentType',
        label: 'Ödəniş növü',
        defaultWidth: 170,
        minWidth: 110,
        maxWidth: 260,
        render: (e) => PAYMENT_LABELS[e.paymentType ?? ''] ?? <span className="text-[#94a3b8]">—</span>,
      },
      {
        id: 'amount',
        label: 'Məbləğ',
        defaultWidth: 120,
        minWidth: 90,
        maxWidth: 200,
        sortable: true,
        render: (e) =>
          e.status === 'UNSUCCESSFUL' && !e.amount ? (
            <span className="block text-right text-[#94a3b8]">—</span>
          ) : (
            <span className="block text-right tabular-nums">{formatAzn(e.amount)}</span>
          ),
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
        render: (e) =>
          e.reason ? (
            <span className="block truncate" title={reasonLabel(e.reason)}>{reasonLabel(e.reason)}</span>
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

      <EntriesOverview
        loading={cardLoading}
        summary={summary}
        status={status}
        onToggleStatus={toggleStatus}
      />

      <div id="entries" className="flex scroll-mt-24 flex-wrap items-center gap-3">
        <ListSearch value={query} onChange={(v) => patchFilter(() => setQuery(v))} placeholder="Ad, telefon və ya ID" />
        <FilterMenu label="Nəticə" options={STATUS_OPTIONS} selected={status} onChange={(v) => patchFilter(() => setStatus(v))} />
        <FilterMenu label="Bütün vaxtlar" options={rangeOptions} selected={range?.choice ?? null} onChange={onRangeChange} />
        <button type="button" onClick={handleExport} disabled={exporting} className="fn-control is-lg" aria-label="İxrac et">
          {exporting ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}
          <span>İxrac et</span>
        </button>
      </div>

      <AdminDataTable
        storageKey="gym-entries-v2"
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

type Summary = NonNullable<ReturnType<typeof useGymEntriesSummaryQuery>['data']>

function EntriesOverview({
  loading,
  summary,
  status,
  onToggleStatus,
}: {
  loading: boolean
  summary?: Summary
  status: GymEntryStatus | null
  onToggleStatus: (value: GymEntryStatus) => void
}) {
  const days = useMemo(() => {
    if (!summary) return []
    const start = new Date(`${summary.dateFrom}T00:00:00`)
    return summary.trends.successful.map((successful, i) => {
      const d = new Date(start)
      d.setDate(start.getDate() + i)
      return { label: format(d, 'dd.MM'), date: format(d, 'd MMMM yyyy', { locale: az }), successful, failed: summary.trends.failed[i] ?? 0, profit: summary.trends.profit[i] ?? 0 }
    })
  }, [summary])

  const successful = summary?.successful ?? 0
  const failed = summary?.failed ?? 0
  const attempts = successful + failed
  const rate = attempts ? Math.round((successful / attempts) * 100) : null

  const metrics: { label: string; value: string; filter?: GymEntryStatus; dot?: string }[] = [
    { label: 'Gəlir', value: formatAzn(summary?.totalProfit ?? 0) },
    { label: 'Uğurlu girişlər', value: successful.toLocaleString('az-AZ'), filter: 'SUCCESSFUL', dot: SUCCESS_COLOR },
    { label: 'Uğursuz girişlər', value: failed.toLocaleString('az-AZ'), filter: 'UNSUCCESSFUL', dot: FAILED_COLOR },
    { label: 'Uğur faizi', value: rate === null ? '—' : `${rate}%` },
  ]

  return (
    <section className="rounded-xl border border-[#ececed] bg-white" aria-busy={loading}>
      <div className="grid grid-cols-2 sm:grid-cols-4">
        {metrics.map((m, i) => {
          const active = m.filter !== undefined && status === m.filter
          const body = (
            <>
              <span className="flex items-center gap-1.5 text-[13px] text-[#64748b]">
                {m.dot ? <span aria-hidden className="size-2 rounded-full" style={{ background: m.dot }} /> : null}
                {m.label}
              </span>
              {loading ? (
                <span className="fn-skeleton mt-1.5 !h-7 !w-24" />
              ) : (
                <span className="mt-1 text-[22px] font-semibold leading-8 tabular-nums text-[#0f172a]">{m.value}</span>
              )}
            </>
          )
          const cell = cn('flex flex-col px-5 py-4', i > 0 && 'sm:border-l sm:border-[#ececed]', i % 2 === 1 && 'border-l border-[#ececed] sm:border-l', i >= 2 && 'border-t border-[#ececed] sm:border-t-0')
          return m.filter ? (
            <button
              key={m.label}
              type="button"
              aria-pressed={active}
              title={active ? 'Filtri sıfırla' : 'Cədvəli bu nəticəyə görə süz'}
              onClick={() => onToggleStatus(m.filter!)}
              className={cn(cell, 'cursor-pointer text-left transition-colors hover:bg-[#f8fafc]', active && 'bg-[#00b4cc]/[0.06] shadow-[inset_0_-2px_0_#00B4CC]')}
            >
              {body}
            </button>
          ) : (
            <div key={m.label} className={cell}>
              {body}
            </div>
          )
        })}
      </div>

      <div className="border-t border-[#ececed] px-3 pb-2 pt-3">
        <div className="mb-1 flex items-center justify-between px-2 text-[12px] text-[#64748b]">
          <span>Gündəlik girişlər</span>
          <span className="flex items-center gap-3">
            <span className="flex items-center gap-1.5"><span aria-hidden className="size-2 rounded-sm" style={{ background: SUCCESS_COLOR }} />Uğurlu</span>
            <span className="flex items-center gap-1.5"><span aria-hidden className="size-2 rounded-sm" style={{ background: FAILED_COLOR }} />Uğursuz</span>
          </span>
        </div>
        <div className="h-44">
          {loading ? (
            <div className="h-full w-full animate-pulse rounded-lg bg-[#f1f5f9]" />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={days} margin={{ top: 6, right: 8, left: -24, bottom: 0 }} barCategoryGap="22%">
                <CartesianGrid stroke="#eef2f6" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} minTickGap={24} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} width={44} />
                <Tooltip cursor={{ fill: '#0f172a', fillOpacity: 0.04 }} content={<DayTooltip />} />
                <Bar dataKey="successful" stackId="v" fill={SUCCESS_COLOR} />
                <Bar dataKey="failed" stackId="v" fill={FAILED_COLOR} radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </section>
  )
}

function DayTooltip({ active, payload }: { active?: boolean; payload?: { payload: { date: string; successful: number; failed: number; profit: number } }[] }) {
  const d = active ? payload?.[0]?.payload : undefined
  if (!d) return null
  return (
    <div className="min-w-40 rounded-lg border border-[#ececed] bg-white px-3 py-2 text-[12px] shadow-md">
      <p className="mb-1 font-medium text-[#0f172a]">{d.date}</p>
      <p className="flex justify-between gap-4 text-[#475569]"><span>Uğurlu</span><span className="tabular-nums">{d.successful}</span></p>
      <p className="flex justify-between gap-4 text-[#475569]"><span>Uğursuz</span><span className="tabular-nums">{d.failed}</span></p>
      <p className="flex justify-between gap-4 text-[#475569]"><span>Gəlir</span><span className="tabular-nums">{formatAzn(d.profit)}</span></p>
    </div>
  )
}
