'use client'

import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import Link from 'next/link'
import { AdminDataTable, type AdminDataTableColumn } from '@/components/ui/admin-data-table'
import { TablePagination } from '@/components/ui/table-pagination'
import { toCsv } from '@/lib/csv'
import { downloadBlob } from '@/lib/download'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { format } from 'date-fns'
import {
  BadgeCheck,
  Hourglass,
  Layers,
  Medal,
  QrCode,
  RefreshCw,
  Repeat,
  Snowflake,
  Ticket,
  TrendingDown,
  TrendingUp,
  UserPlus,
  Undo2,
  Users,
  Wallet,
  Building2,
  type LucideIcon,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Skeleton } from '@/components/ui/skeleton'
import { DateFilter } from './date-filter'
import { COLOR, formatCount, formatManat } from './format'
import { NetRemainder } from './net-remainder'
import { ObligationSplit } from './obligation-split'
import { Trend } from './trend'
import { PlanMark, planTier } from '@/components/subscriptions/plan-face'
import { lastDays, presetRange, type DatePreset } from '@/modules/dashboard/period'
import { useDashboardV2SummaryQuery, useNewRegistrationsQuery } from '@/modules/dashboard/hooks'
import type {
  DashboardV2PackageCard,
  DashboardV2PackagesTotal,
  DashboardV2TopGym,
} from '@/modules/dashboard/types'

const FAILED_LABEL: Record<string, string> = {
  income: 'gəlir',
  obligations: 'zallara öhdəlik',
  subscriptions: 'abunəliklər',
  topGyms: 'top zallar',
  qrScans: 'QR girişlər',
  homeGym: 'əsas zal seçimləri',
  customers: 'müştərilər',
  registrations: 'qeydiyyatlar',
  conversion: 'konversiya',
  refunds: 'geri qaytarmalar',
}

const REGISTRATION_PRESETS: Array<[DatePreset, string]> = [
  ['TODAY', 'Bu gün'],
  ['YESTERDAY', 'Dünən'],
  ['LAST_7_DAYS', '7 gün'],
  ['LAST_30_DAYS', '30 gün'],
]

const TIER_COLOR: Record<string, string> = {
  // The plan faces' emblem colours (components/subscriptions/plan-face.tsx).
  bronze: '#b97f48',
  silver: '#7885a2',
  gold: '#c99a32',
  platinum: '#7a7a81',
}

/** One hue, light to dark: 1, 3, 6 and 12 months. */
const DURATION_COLOR = ['#67c8d8', '#22a3ba', '#0e7490', '#134e5e']

/** "dd.MM" for each of the `count` days that end on `dateTo`. */
function dayLabels(dateTo?: string, count = 0): string[] {
  if (!dateTo) return []
  const [year, month, day] = dateTo.split('-').map(Number)
  return Array.from({ length: count }, (_, i) =>
    format(new Date(year, month - 1, day - count + 1 + i), 'dd.MM'),
  )
}

function Change({
  value,
  suffix = '',
  invert = false,
}: {
  value: number | null | undefined
  suffix?: string
  /** For numbers that are better when they fall */
  invert?: boolean
}) {
  if (value == null) return null
  const text = `${value > 0 ? '+' : ''}${suffix ? value.toFixed(1) : value}${suffix}`
  const good = invert ? value < 0 : value > 0
  return (
    <span
      title="Əvvəlki eyni uzunluqda dövrlə müqayisə"
      className={cn(
        'inline-flex h-[22px] items-center gap-1 rounded-[6px] px-[7px] text-xs font-medium',
        value === 0
          ? 'bg-secondary text-muted-foreground'
          : good
            ? 'bg-emerald-50 text-emerald-700'
            : 'bg-red-50 text-red-600',
      )}
    >
      {value > 0 ? <TrendingUp size={12} aria-hidden="true" /> : null}
      {value < 0 ? <TrendingDown size={12} aria-hidden="true" /> : null}
      {text}
    </span>
  )
}

function CardShell({ color, children }: { color: string; children: ReactNode }) {
  return (
    <article
      style={{ '--metric': color } as CSSProperties}
      className={cn(
        'group relative flex min-h-48 flex-col overflow-hidden rounded-2xl border border-border bg-card transition-colors duration-200 hover:border-[color-mix(in_srgb,var(--metric)_45%,var(--border))]',
        // On hover, the same look as the customers page stat card.
        'hover:border-[color-mix(in_srgb,var(--metric)_60%,transparent)] hover:bg-[color-mix(in_srgb,var(--metric)_5%,var(--card))]',
      )}
    >
      {children}
    </article>
  )
}

function CardTitle({
  icon: Icon,
  mark,
  href,
  info,
  children,
}: {
  icon: LucideIcon
  /** Shown in place of the icon tile */
  mark?: ReactNode
  /** Makes the whole card open this page */
  href?: string
  info?: string
  children: string
}) {
  return (
    <div className="flex items-center gap-2.5">
      {mark ?? (
        <span
          className={cn(
            'flex size-9 shrink-0 items-center justify-center rounded-xl',
            'bg-[color-mix(in_srgb,var(--metric)_12%,transparent)] text-[var(--metric)] transition-colors duration-200',
            'group-hover:bg-[var(--metric)] group-hover:text-white',
          )}
        >
          <Icon size={18} aria-hidden="true" />
        </span>
      )}
      {/* The explanation shows on hovering the title. */}
      {href ? (
        <Link
          href={href}
          title={info}
          className="text-sm text-muted-foreground outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:ring-2 focus-visible:after:ring-[var(--metric)]"
        >
          {children}
        </Link>
      ) : (
        <span
          title={info}
          className="text-sm text-muted-foreground"
        >
          {children}
        </span>
      )}
    </div>
  )
}

function MetricCard({
  title,
  icon,
  color,
  href,
  info,
  value,
  change,
  values,
  dateTo,
  formatValue = formatCount,
}: {
  title: string
  icon: LucideIcon
  color: string
  href?: string
  info?: string
  /** null when its data failed to load, so a failure never reads as zero */
  value: string | null
  change?: ReactNode
  values?: number[] | null
  /** Day of the last value */
  dateTo?: string
  formatValue?: (value: number) => string
}) {
  return (
    <CardShell color={color}>
      <div className="px-5 pt-5 pb-3">
        <CardTitle icon={icon} href={href} info={info}>
          {title}
        </CardTitle>
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
          <p className="text-3xl font-semibold tracking-tight text-[#14234b] dark:text-white">
            {value ?? '—'}
          </p>
          {value === null ? null : change}
        </div>
      </div>
      <Trend
        values={value === null ? null : values}
        labels={dayLabels(dateTo, values?.length)}
        format={formatValue}
      />
    </CardShell>
  )
}

function href(path: string, filters: Record<string, string | number>): string {
  return `${path}?${new URLSearchParams(Object.entries(filters).map(([key, value]) => [key, String(value)]))}`
}

const ACTIVE_LIST = '/dashboard/subscriptions'

/** People who registered, over a period of its own: today until another one is picked. */
function NewRegistrationsCard() {
  const [preset, setPreset] = useState<DatePreset>('TODAY')
  const range = presetRange(preset)
  const { data, isError } = useNewRegistrationsQuery(range)
  return (
    <CardShell color={COLOR.violet}>
      <div className="flex flex-1 flex-col px-5 pt-5 pb-5">
        <CardTitle icon={UserPlus} href={href('/customers', { registrationFrom: range.dateFrom, registrationTo: range.dateTo })}>
          Yeni qeydiyyatlar
        </CardTitle>
        <p className="mt-3 text-3xl font-semibold tracking-tight text-[#14234b] dark:text-white">
          {isError ? '—' : formatCount(data?.count)}
        </p>
        {/* Above the card-wide link, so a chip picks the period instead of opening the list. */}
        <div role="group" aria-label="Qeydiyyat dövrü" className="relative z-10 mt-auto flex gap-1 pt-4">
          {REGISTRATION_PRESETS.map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={preset === key}
              onClick={() => setPreset(key)}
              className={cn(
                'h-7 flex-1 rounded-[6px] px-1 text-xs font-medium whitespace-nowrap transition-colors',
                preset === key
                  ? 'bg-[var(--metric)] text-white'
                  : 'bg-[color-mix(in_srgb,var(--metric)_8%,transparent)] text-muted-foreground hover:text-foreground',
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </CardShell>
  )
}

/** All plans together, split by how long people bought for. */
function AllPackagesCard({ total }: { total: DashboardV2PackagesTotal }) {
  const facts = [
    ['Son 7 gündə alınan', formatCount(total.newLast7Days)],
    ['30 gündə bitir', formatCount(total.endingIn30Days)],
    ['Dövr üzrə gəlir', total.revenue == null ? '—' : formatManat(total.revenue)],
  ]
  return (
    <article
      style={{ '--metric': COLOR.cyan } as CSSProperties}
      className="group relative grid gap-6 rounded-2xl border border-border bg-card p-5 transition-colors duration-200 hover:border-[color-mix(in_srgb,var(--metric)_60%,transparent)] hover:bg-[color-mix(in_srgb,var(--metric)_5%,var(--card))] lg:grid-cols-[200px_1fr_220px] lg:items-center lg:gap-8"
    >
      <div>
        <CardTitle icon={Layers} href={ACTIVE_LIST}>
          Bütün abunəliklər
        </CardTitle>
        <div className="mt-3 flex items-center gap-3">
          <p className="text-3xl font-semibold tracking-tight text-[#14234b] dark:text-white">{formatCount(total.activeCount)}</p>
          <Change value={total.delta} />
        </div>
      </div>
      <div className="flex flex-col gap-3">
        <div className="flex h-2.5 gap-0.5" aria-hidden="true">
          {total.byDuration.map(({ months, share }, i) => (
            <div key={months} className="min-w-1 rounded-[3px]" style={{ width: `${share}%`, background: DURATION_COLOR[i] }} />
          ))}
        </div>
        <ul className="grid grid-cols-2 gap-1.5 text-sm sm:grid-cols-4">
          {total.byDuration.map(({ months, count, share }, i) => (
            <li
              key={months}
              className="rounded-[6px] px-3 py-2"
              style={{ background: `color-mix(in srgb, ${DURATION_COLOR[i]} 10%, transparent)` }}
            >
              <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <span className="size-2 rounded-[2px]" style={{ background: DURATION_COLOR[i] }} aria-hidden="true" />
                {months} ay
              </span>
              <span className="mt-0.5 flex items-baseline gap-1.5">
                <span className="font-semibold text-foreground tabular-nums">{formatCount(count)}</span>
                <span className="text-xs text-muted-foreground tabular-nums">{share.toFixed(0)}%</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
      <dl className="divide-y divide-border text-sm lg:border-l lg:border-border lg:pl-6">
        {facts.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 py-2 first:pt-0 last:pb-0">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="font-semibold text-foreground tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </article>
  )
}

/** 1, 3, 6 and 12 months: the plan's own colour, light to dark. */
const DURATION_SHADE = [35, 55, 78, 100]

function PackageCard({ card }: { card: DashboardV2PackageCard }) {
  const tier = planTier(card.packageName || '')
  const shade = (i: number) => `color-mix(in srgb, var(--metric) ${DURATION_SHADE[i] ?? 100}%, transparent)`
  return (
    <CardShell color={TIER_COLOR[(card.packageName || '').toLowerCase()] ?? COLOR.cyan}>
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-2">
          <CardTitle
            icon={Medal}
            mark={tier ? <PlanMark tier={tier} /> : undefined}
            href={href(ACTIVE_LIST, { packageId: card.packageId })}
          >
            {card.packageName}
          </CardTitle>
          <span
            title="Bütün aktiv abunəliklərdə payı"
            className="rounded-[6px] bg-[color-mix(in_srgb,var(--metric)_12%,transparent)] px-2 py-1 text-xs font-medium text-foreground tabular-nums"
          >
            {card.sharePct.toFixed(0)}%
          </span>
        </div>
        <div className="mt-3 flex items-center gap-3">
          <p className="text-3xl font-semibold tracking-tight text-[#14234b] dark:text-white">
            {formatCount(card.activeCount)}
          </p>
          <Change value={card.activeDelta} />
        </div>
        {/* How long people bought this plan for: one bar, one shade per length. */}
        <div className="mt-auto pt-5">
          <div className="flex h-2.5 gap-0.5" aria-hidden="true">
            {card.byDuration.map(({ months, share }, i) =>
              share > 0 ? (
                <div key={months} className="min-w-1 rounded-[3px]" style={{ width: `${share}%`, background: shade(i) }} />
              ) : null,
            )}
          </div>
          <ul className="mt-3 grid grid-cols-4 gap-2 text-sm">
            {card.byDuration.map(({ months, count, share }, i) => (
              <li key={months} title={`${months} ay: ${formatCount(count)}, ${share.toFixed(0)}%`}>
                <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <span className="size-2 rounded-[2px]" style={{ background: shade(i) }} aria-hidden="true" />
                  {months} ay
                </span>
                <span className="mt-0.5 flex items-baseline gap-1">
                  <span className="font-semibold text-foreground tabular-nums">{formatCount(count)}</span>
                  <span className="text-xs text-muted-foreground tabular-nums">{share.toFixed(0)}%</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </CardShell>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-base font-semibold text-foreground">{title}</h2>
      {children}
    </section>
  )
}

function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-8" role="status" aria-label="Yüklənir">
      {[3, 4, 5].map((count) => (
        <div key={count} className="flex flex-col gap-4">
          <Skeleton className="h-5 w-28" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:flex">
            {Array.from({ length: count }, (_, i) => (
              <Skeleton key={i} className="h-48 rounded-2xl xl:flex-1" />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

type GymColumn = keyof typeof GYM_COLUMNS

const GYM_COLUMNS = {
  gymName: 'Zal',
  category: 'Kateqoriya',
  packages: 'Paketlər',
  qrCount: 'QR girişlər',
  uniqueCustomers: 'Unikal müştəri',
  primaryGymSelectors: 'Əsas zal seçən',
  amount: 'Hesablanmış ödəniş',
  trendPct: 'Trend',
} satisfies Partial<Record<keyof DashboardV2TopGym, string>>

/** Rows without a value stay last in both directions. */
function compareGyms(
  a: DashboardV2TopGym,
  b: DashboardV2TopGym,
  { key, descending }: { key: GymColumn; descending: boolean },
): number {
  const [x, y] = [a[key], b[key]]
  if (x == null || y == null) return Number(x == null) - Number(y == null)
  const order = typeof x === 'string' ? x.localeCompare(String(y), 'az') : x - Number(y)
  return descending ? -order : order
}

const GYMS_PER_PAGE = 10

/** Up to 50 gyms with the most entries in the period, paged, sorted and exported here in the browser. */
function TopGymsTable({ gyms }: { gyms: DashboardV2TopGym[] }) {
  const router = useRouter()
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(GYMS_PER_PAGE)
  const [sort, setSort] = useState<{ key: GymColumn; descending: boolean }>({ key: 'qrCount', descending: true })
  const [selected, setSelected] = useState<Map<number, DashboardV2TopGym>>(new Map())

  // Rank by entries, whatever the sort, for the export's "#" column.
  const rank = useMemo(
    () => new Map([...gyms].sort((a, b) => b.qrCount - a.qrCount).map((gym, i) => [gym.gymId, i + 1])),
    [gyms],
  )
  const sorted = useMemo(() => [...gyms].sort((a, b) => compareGyms(a, b, sort)), [gyms, sort])
  const rows = sorted.slice((page - 1) * perPage, page * perPage)

  // A new period is a new list: start over.
  useEffect(() => {
    setPage(1)
    setSelected(new Map())
  }, [gyms])

  const allOnPage = rows.length > 0 && rows.every((gym) => selected.has(gym.gymId))
  const someOnPage = rows.some((gym) => selected.has(gym.gymId))

  function toggleAll() {
    setSelected((prev) => {
      const next = new Map(prev)
      rows.forEach((gym) => (allOnPage ? next.delete(gym.gymId) : next.set(gym.gymId, gym)))
      return next
    })
  }

  function toggleOne(id: number) {
    const gym = gyms.find((g) => g.gymId === id)
    if (!gym) return
    setSelected((prev) => {
      const next = new Map(prev)
      if (!next.delete(id)) next.set(id, gym)
      return next
    })
  }

  function exportSelected() {
    const keys = Object.keys(GYM_COLUMNS) as GymColumn[]
    const chosen = sorted.filter((gym) => selected.has(gym.gymId))
    const csv = toCsv([
      ['#', ...keys.map((key) => GYM_COLUMNS[key])],
      ...chosen.map((gym) => [
        rank.get(gym.gymId),
        // Money to the qəpik, trend to a tenth; the API sends raw floats.
        ...keys.map((key) =>
          key === 'amount' ? gym.amount.toFixed(2) : key === 'trendPct' ? (gym.trendPct?.toFixed(1) ?? '') : (gym[key] ?? ''),
        ),
      ]),
    ])
    downloadBlob(`top-zallar_${new Date().toISOString().slice(0, 10)}.csv`, '\uFEFF' + csv, 'text/csv;charset=utf-8;')
  }

  const sortable = (key: GymColumn) => ({
    sortState: (sort.key !== key ? 'none' : sort.descending ? 'desc' : 'asc') as 'asc' | 'desc' | 'none',
    onSort: () => setSort((prev) => ({ key, descending: prev.key === key ? !prev.descending : true })),
  })

  const columns: AdminDataTableColumn<DashboardV2TopGym>[] = [
    {
      id: 'gymName', label: GYM_COLUMNS.gymName, defaultWidth: 200, minWidth: 140, flex: true, ...sortable('gymName'),
      render: (gym) => <span className="block truncate font-medium" title={gym.gymName}>{gym.gymName}</span>,
    },
    { id: 'category', label: GYM_COLUMNS.category, defaultWidth: 120, minWidth: 100, ...sortable('category'), render: (gym) => <span className="block truncate">{gym.category || '—'}</span> },
    { id: 'packages', label: GYM_COLUMNS.packages, defaultWidth: 110, minWidth: 95, ...sortable('packages'), render: (gym) => <span className="block truncate">{gym.packages || '—'}</span> },
    { id: 'qrCount', label: GYM_COLUMNS.qrCount, defaultWidth: 120, minWidth: 120, ...sortable('qrCount'), render: (gym) => <span className="font-medium tabular-nums">{formatCount(gym.qrCount)}</span> },
    { id: 'uniqueCustomers', label: GYM_COLUMNS.uniqueCustomers, defaultWidth: 135, minWidth: 135, ...sortable('uniqueCustomers'), render: (gym) => <span className="tabular-nums">{formatCount(gym.uniqueCustomers)}</span> },
    { id: 'primaryGymSelectors', label: GYM_COLUMNS.primaryGymSelectors, defaultWidth: 140, minWidth: 140, ...sortable('primaryGymSelectors'), render: (gym) => <span className="tabular-nums">{formatCount(gym.primaryGymSelectors)}</span> },
    { id: 'amount', label: GYM_COLUMNS.amount, defaultWidth: 180, minWidth: 180, ...sortable('amount'), render: (gym) => <span className="tabular-nums">{formatManat(gym.amount)}</span> },
    { id: 'trendPct', label: GYM_COLUMNS.trendPct, defaultWidth: 100, minWidth: 100, ...sortable('trendPct'), render: (gym) => <Change value={gym.trendPct} suffix="%" /> },
  ]

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-foreground">Top zallar</h2>
        <Link href="/gyms" className="text-sm font-medium text-[#00B4CC] hover:underline">
          Bütün zallar
        </Link>
      </div>
      <AdminDataTable
        storageKey="dashboard-top-gyms"
        columns={columns}
        rows={rows}
        getRowId={(gym) => gym.gymId}
        emptyTitle="Seçilmiş dövr üçün zal girişi yoxdur."
        onRowClick={(gym) => router.push(`/gyms/${gym.gymId}`)}
        selectedCount={selected.size}
        selectedLabel={`${selected.size} zal seçildi`}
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
        total={gyms.length}
        page={page}
        perPage={perPage}
        onChange={setPage}
        onPerPageChange={(size) => {
          setPerPage(size)
          setPage(1)
        }}
      />
    </section>
  )
}

export function DashboardPage() {
  const [range, setRange] = useState(() => lastDays(30))
  const query = useDashboardV2SummaryQuery(range)
  const data = query.data

  const { finance, customers, subscriptions, qr } = data ?? {}
  const packageCards = data?.packageCards ?? []
  const dateTo = data?.dateTo
  const failed = new Set(data?.blockErrors)
  const incomeFailed = !finance || failed.has('income')
  const refunds = failed.has('refunds') ? null : finance?.refunds
  const obligationFailed = !finance || failed.has('obligations')
  const customersFailed = !customers || failed.has('customers')

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <h1 className="text-xl font-bold text-foreground">Dashboard</h1>
        <div className="flex flex-wrap items-center gap-2">
          <DateFilter range={range} onChange={setRange} />
          <button
            type="button"
            onClick={() => query.refetch()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-2 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <RefreshCw
              size={14}
              className={cn(query.isFetching && 'animate-spin motion-reduce:animate-none')}
              aria-hidden="true"
            />
            Yenilə
          </button>
        </div>
      </div>

      {failed.size > 0 ? (
        <p className="text-xs text-amber-700">
          Yüklənmədi: {[...failed].map((block) => FAILED_LABEL[block] ?? block).join(', ')}
        </p>
      ) : null}

      {query.isError ? (
        <p className="text-sm text-destructive">Dashboard məlumatı yüklənmədi</p>
      ) : null}
      {query.isLoading ? <DashboardSkeleton /> : null}

      {data ? (
        <>
          <Section title="Maliyyə">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <MetricCard
                title="Ümumi gəlir"
                icon={Wallet}
                color={COLOR.cyan}
                href={href('/dashboard/payments', { ...range })}
                info="Uğurlu bank ödənişləri çıxılsın bankın təsdiqlədiyi geri qaytarmalar. FitCoin ilə tam ödənişlər və bankdan hələ köçürülməmiş taksitlər daxil deyil."
                value={incomeFailed ? null : formatManat(finance.totalIncome)}
                change={<Change value={finance?.incomeDeltaPct} suffix="%" />}
                values={finance?.incomeSparkline}
                dateTo={dateTo}
                formatValue={formatManat}
              />
              <MetricCard
                title="Geri qaytarmalar"
                icon={Undo2}
                color={COLOR.wine}
                href={href('/dashboard/refunds', { ...range })}
                info="Bankın seçilmiş dövrdə təsdiqlədiyi geri qaytarmalar. Faiz ödənilən məbləğdəki payıdır."
                value={refunds ? formatManat(refunds.amount) : null}
                change={<Change value={refunds?.deltaCount} invert />}
                values={refunds?.sparkline}
                dateTo={dateTo}
                formatValue={formatManat}
              />
              <MetricCard
                title="Zallara öhdəlik"
                icon={Building2}
                color={COLOR.orange}
                href="/hesabatlar/zallar-uzre-odenis"
                info="Müştərilərin uğurlu QR girişlərinə görə zallara hesablanmış məbləğ."
                value={obligationFailed ? null : formatManat(finance.totalObligation)}
                change={<Change value={finance?.obligationDeltaPct} suffix="%" invert />}
                values={finance?.obligationSparkline}
                dateTo={dateTo}
                formatValue={formatManat}
              />
            </div>
            {finance ? (
              <NetRemainder
                finance={finance}
                labels={dayLabels(dateTo, finance.incomeSparkline.length)}
                change={<Change value={finance.netDeltaPct} suffix="%" />}
              />
            ) : null}
            {obligationFailed ? null : (
              <ObligationSplit finance={finance} formatCount={formatCount} formatAmount={formatManat} />
            )}
          </Section>

          <Section title="Müştərilər">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <MetricCard
                title="Ümumi müştərilər"
                icon={Users}
                color={COLOR.blue}
                href="/customers"
                value={customersFailed ? null : formatCount(customers.totalCustomers)}
                change={<Change value={customers?.totalDeltaPct} suffix="%" />}
                values={customers?.totalSparkline}
                dateTo={dateTo}
              />
              <NewRegistrationsCard />
              <MetricCard
                title="Aktiv abunəlik sayı"
                icon={BadgeCheck}
                color={COLOR.teal}
                href={ACTIVE_LIST}
                info="Bu gün müddəti davam edən abunəliklər. Dondurulmuş olanlar daxil deyil."
                value={customersFailed ? null : formatCount(customers.activeSubscriptions)}
                change={<Change value={customers?.activeDelta} />}
                values={customers?.activeSparkline}
                dateTo={dateTo}
              />
              <MetricCard
                title="Ümumi QR giriş"
                icon={QrCode}
                color={COLOR.cyan}
                info="Zallara uğurlu QR girişlər."
                value={qr ? formatCount(qr.totalScans) : null}
                change={<Change value={qr?.totalDeltaPct} suffix="%" />}
                values={qr?.sparkline}
                dateTo={dateTo}
              />
            </div>
          </Section>

          <Section title="Abunəliklər">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <MetricCard
                title="Yeni abunəliklər"
                icon={Ticket}
                color={COLOR.violet}
                info="Seçilmiş dövrdə başlayan abunəliklər."
                value={subscriptions ? formatCount(subscriptions.startedInPeriod) : null}
                change={<Change value={subscriptions?.startedDeltaPct} suffix="%" />}
                values={subscriptions?.startedSparkline}
                dateTo={dateTo}
              />
              <MetricCard
                title="Dondurulmuş"
                icon={Snowflake}
                color={COLOR.blue}
                href={href('/customers', { status: 'FROZEN' })}
                value={subscriptions ? formatCount(subscriptions.frozenCount) : null}
                change={<Change value={subscriptions?.frozenDelta} invert />}
                values={subscriptions?.frozenSparkline}
                dateTo={dateTo}
              />
              <MetricCard
                title="Bitmiş"
                icon={Hourglass}
                color={COLOR.wine}
                href={href('/customers', { status: 'FINISHED' })}
                info="Seçilmiş dövrdə müddəti bitən abunəliklər."
                value={subscriptions ? formatCount(subscriptions.endedInPeriod) : null}
                change={<Change value={subscriptions?.endedDelta} invert />}
                values={subscriptions?.endedSparkline}
                dateTo={dateTo}
              />
              <MetricCard
                title="Yenilənən"
                icon={Repeat}
                color={COLOR.cyan}
                info="Seçilmiş dövrdə, əvvəllər də abunəliyi olmuş müştərilərin aldığı abunəliklər."
                value={subscriptions ? formatCount(subscriptions.renewedInPeriod) : null}
                change={<Change value={subscriptions?.renewedDelta} />}
                values={subscriptions?.renewedSparkline}
                dateTo={dateTo}
              />
            </div>
          </Section>

          <Section title="Aktiv abunəliklər, paketlər üzrə">
            {packageCards.length > 0 ? (
              <>
                {data.packagesTotal ? <AllPackagesCard total={data.packagesTotal} /> : null}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  {packageCards.map((card) => (
                    <PackageCard key={card.packageId} card={card} />
                  ))}
                </div>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">Paket məlumatı yoxdur</p>
            )}
          </Section>

          <TopGymsTable gyms={data.topGyms ?? []} />
        </>
      ) : null}
    </div>
  )
}
