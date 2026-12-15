'use client'

import { useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import Link from 'next/link'
import { format, parseISO } from 'date-fns'
import { az } from 'date-fns/locale'
import type { DateRange } from 'react-day-picker'
import {
  ArrowDown,
  BadgeCheck,
  CalendarDays,
  CircleCheckBig,
  Download,
  Hourglass,
  Info,
  Medal,
  Moon,
  Percent,
  QrCode,
  RefreshCw,
  Repeat,
  Snowflake,
  Sun,
  Ticket,
  TrendingDown,
  TrendingUp,
  UserPlus,
  Users,
  Wallet,
  Banknote,
  Building2,
  type LucideIcon,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { SelectDropdown } from '@/components/ui/select-dropdown'
import { Skeleton } from '@/components/ui/skeleton'
import { Trend } from './trend'
import { lastDays, type LocalDateRangeParams } from '@/modules/dashboard/period'
import { useDashboardV2SummaryQuery } from '@/modules/dashboard/hooks'
import type {
  DashboardV2AppQr,
  DashboardV2PackageCard,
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
}

const COLOR = {
  cyan: '#0891b2',
  violet: '#7c3aed',
  orange: '#ea580c',
  blue: '#2563eb',
  green: '#059669',
  rose: '#e11d48',
  slate: '#64748b',
}

const TIER_COLOR: Record<string, string> = {
  bronze: '#b87333',
  silver: '#7c8797',
  gold: '#c08a00',
  platinum: '#52525b',
}

/** One hue, light to dark: 1, 3, 6 and 12 months. */
const DURATION_COLOR = ['#67c8d8', '#22a3ba', '#0e7490', '#134e5e']

function formatCount(value: number | null | undefined): string {
  if (value == null) return '—'
  return Math.round(value).toLocaleString('en-US').replace(/,/g, '\u00a0')
}

function formatManat(value: number): string {
  return `${formatCount(value)}\u00a0₼`
}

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
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium',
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
      className="relative flex min-h-48 flex-col overflow-hidden rounded-2xl border border-border bg-card transition-colors duration-200 hover:border-[color-mix(in_srgb,var(--metric)_45%,var(--border))]"
    >
      {children}
    </article>
  )
}

function CardTitle({
  icon: Icon,
  href,
  info,
  children,
}: {
  icon: LucideIcon
  /** Makes the whole card open this page */
  href?: string
  info?: string
  children: string
}) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[color-mix(in_srgb,var(--metric)_12%,transparent)] text-[var(--metric)]">
        <Icon size={18} aria-hidden="true" />
      </span>
      {href ? (
        <Link
          href={href}
          className="text-sm text-muted-foreground outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:ring-2 focus-visible:after:ring-[var(--metric)]"
        >
          {children}
        </Link>
      ) : (
        <span className="text-sm text-muted-foreground">{children}</span>
      )}
      {info ? (
        <Popover>
          <PopoverTrigger
            aria-label={`${children}: izah`}
            className="relative z-10 ml-auto p-1 text-muted-foreground/60 hover:text-foreground"
          >
            <Info size={15} aria-hidden="true" />
          </PopoverTrigger>
          <PopoverContent align="end" className="w-64 rounded-xl p-3 text-xs leading-relaxed">
            {info}
          </PopoverContent>
        </Popover>
      ) : null}
    </div>
  )
}

function Meter({ percent }: { percent: number }) {
  return (
    <div className="h-2 overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--metric)_15%,transparent)]">
      <div
        className="h-full rounded-full bg-[var(--metric)] transition-[width] duration-500 motion-reduce:transition-none"
        style={{ width: `${Math.min(100, Math.max(0, percent))}%` }}
      />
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
  note,
  values,
  dateTo,
  formatValue = formatCount,
  percent,
}: {
  title: string
  icon: LucideIcon
  color: string
  href?: string
  info?: string
  /** null when its data failed to load, so a failure never reads as zero */
  value: string | null
  change?: ReactNode
  note?: string
  values?: number[] | null
  /** Day of the last value */
  dateTo?: string
  formatValue?: (value: number) => string
  /** Shows a share bar in place of the trend line */
  percent?: number
}) {
  return (
    <CardShell color={color}>
      <div className="px-5 pt-5 pb-3">
        <CardTitle icon={icon} href={href} info={info}>
          {title}
        </CardTitle>
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
          <p className="text-3xl font-semibold tracking-tight text-foreground">{value ?? '—'}</p>
          {value === null ? null : change}
        </div>
        {note && value !== null ? <p className="mt-1 text-xs text-muted-foreground">{note}</p> : null}
      </div>
      {percent === undefined ? (
        <Trend
          values={value === null ? null : values}
          labels={dayLabels(dateTo, values?.length)}
          format={formatValue}
        />
      ) : (
        <div className="mt-auto px-5 pb-6">
          <Meter percent={percent} />
        </div>
      )}
    </CardShell>
  )
}

const DURATIONS = [1, 3, 6, 12]

function durationCount(card: DashboardV2PackageCard, months: number): number {
  return card.durations?.find((duration) => duration.months === months)?.count ?? 0
}

function customersHref(filters: Record<string, string | number>): string {
  return `/customers?${new URLSearchParams(
    Object.entries(filters).map(([key, value]) => [key, String(value)]),
  )}`
}

/** All plans together, split by how long people bought for. */
function DurationSplit({ cards }: { cards: DashboardV2PackageCard[] }) {
  const active = cards.reduce((sum, card) => sum + card.activeCount, 0)
  return (
    <div className="grid gap-5 rounded-2xl border border-border bg-card p-5 lg:grid-cols-[auto_1fr] lg:items-center lg:gap-10">
      <div className="flex items-baseline gap-3 lg:flex-col lg:gap-1">
        <p className="text-sm text-muted-foreground">Bütün abunəliklər</p>
        <p className="text-3xl font-semibold tracking-tight text-foreground">{formatCount(active)}</p>
      </div>
      <div className="flex flex-col gap-3">
        <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-secondary" aria-hidden="true">
          {DURATIONS.map((months, i) => (
            <div
              key={months}
              style={{
                width: `${active ? (cards.reduce((sum, card) => sum + durationCount(card, months), 0) / active) * 100 : 0}%`,
                background: DURATION_COLOR[i],
              }}
            />
          ))}
        </div>
        <ul className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          {DURATIONS.map((months, i) => {
            const count = cards.reduce((sum, card) => sum + durationCount(card, months), 0)
            return (
              <li key={months}>
                <Link
                  href={customersHref({ status: 'ACTIVE', duration: months })}
                  className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground"
                >
                  <span
                    className="size-2.5 rounded-full"
                    style={{ background: DURATION_COLOR[i] }}
                    aria-hidden="true"
                  />
                  {months} ay
                  <span className="font-medium text-foreground">{formatCount(count)}</span>
                  {active ? <span className="text-xs">{Math.round((count / active) * 100)}%</span> : null}
                </Link>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}

function PackageCard({ card }: { card: DashboardV2PackageCard }) {
  const facts = [
    ['Son 7 gündə alınan', formatCount(card.last7DaysCount)],
    ['Dondurulmuş', formatCount(card.frozenCount)],
    ['30 gündə bitir', formatCount(card.endingIn30DaysCount)],
    ['Dövr üzrə gəlir', card.revenue == null ? '—' : formatManat(card.revenue)],
  ]
  return (
    <CardShell color={TIER_COLOR[(card.packageName || '').toLowerCase()] ?? COLOR.cyan}>
      <div className="flex flex-1 flex-col gap-4 p-5">
        <CardTitle
          icon={Medal}
          href={customersHref({ status: 'ACTIVE', package: card.packageId })}
        >
          {card.packageName}
        </CardTitle>
        <div className="flex items-center gap-3">
          <p className="text-3xl font-semibold tracking-tight text-foreground">
            {formatCount(card.activeCount)}
          </p>
          <Change value={card.activeDelta} />
          <span className="ml-auto text-xs text-muted-foreground">payı {card.sharePct.toFixed(0)}%</span>
        </div>
        <Meter percent={card.sharePct} />
        <ul className="grid grid-cols-4 text-sm">
          {DURATIONS.map((months) => (
            <li key={months}>
              <Link
                href={customersHref({ status: 'ACTIVE', package: card.packageId, duration: months })}
                className="relative z-10 block hover:text-[var(--metric)]"
              >
                <span className="block text-xs text-muted-foreground">{months} ay</span>
                <span className="font-medium">{formatCount(durationCount(card, months))}</span>
              </Link>
            </li>
          ))}
        </ul>
        <dl className="mt-auto space-y-1.5 border-t border-border pt-4 text-sm">
          {facts.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-2">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="font-medium text-foreground">{value}</dd>
            </div>
          ))}
        </dl>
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

function TopGymsTable({ gyms }: { gyms: DashboardV2TopGym[] }) {
  const [limit, setLimit] = useState('10')
  const [sort, setSort] = useState<{ key: GymColumn; descending: boolean }>({
    key: 'qrCount',
    descending: true,
  })
  const rows = useMemo(
    () => [...gyms].sort((a, b) => compareGyms(a, b, sort)).slice(0, Number(limit)),
    [gyms, limit, sort],
  )

  return (
    <section className="rounded-2xl border border-border bg-card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
        <div>
          <h3 className="text-base font-semibold text-foreground">Top zallar</h3>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>Göstər</span>
            <SelectDropdown
              value={limit}
              onChange={setLimit}
              options={[
                { value: '5', label: 'Top 5' },
                { value: '10', label: 'Top 10' },
                { value: '20', label: 'Top 20' },
              ]}
            />
          </div>
          <Link href="/gyms" className="text-sm font-medium text-[#00B4CC] hover:underline">
            Bütün zallar →
          </Link>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px] text-sm">
          <thead className="bg-secondary/40 text-left text-xs text-muted-foreground">
            <tr>
              <th className="px-4 py-3 font-medium">#</th>
              {(Object.keys(GYM_COLUMNS) as GymColumn[]).map((key) => (
                <th
                  key={key}
                  className="px-4 py-3 font-medium"
                  aria-sort={sort.key !== key ? undefined : sort.descending ? 'descending' : 'ascending'}
                >
                  <button
                    type="button"
                    onClick={() =>
                      setSort((prev) => ({ key, descending: prev.key === key ? !prev.descending : true }))
                    }
                    className={cn(
                      'inline-flex items-center gap-1 whitespace-nowrap hover:text-foreground',
                      sort.key === key && 'text-foreground',
                    )}
                  >
                    {GYM_COLUMNS[key]}
                    <ArrowDown
                      size={12}
                      aria-hidden="true"
                      className={cn(
                        'transition-transform',
                        sort.key !== key && 'opacity-0',
                        !sort.descending && 'rotate-180',
                      )}
                    />
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((gym, index) => (
              <tr key={gym.gymId} className="border-t border-border hover:bg-secondary/20">
                <td className="px-4 py-3 text-muted-foreground">{index + 1}</td>
                <td className="px-4 py-3">
                  <Link href={`/gyms/${gym.gymId}`} className="font-medium text-[#00B4CC] hover:underline">
                    {gym.gymName}
                  </Link>
                </td>
                <td className="px-4 py-3">{gym.category || '—'}</td>
                <td className="px-4 py-3">{gym.packages || '—'}</td>
                <td className="px-4 py-3 font-medium">{gym.qrCount}</td>
                <td className="px-4 py-3">{gym.uniqueCustomers}</td>
                <td className="px-4 py-3">{gym.primaryGymSelectors}</td>
                <td className="px-4 py-3">{formatManat(gym.amount)}</td>
                <td className="px-4 py-3">
                  <Change value={gym.trendPct} suffix="%" />
                </td>
              </tr>
            ))}
            {rows.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-4 py-8 text-center text-sm text-muted-foreground">
                  Məlumat yoxdur
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </section>
  )
}

const PRESETS = [
  { label: 'Bu gün', range: () => lastDays(1) },
  { label: 'Dünən', range: () => lastDays(1, 1) },
  { label: '7 gün', range: () => lastDays(7) },
  { label: '30 gün', range: () => lastDays(30) },
]

/** Longest period the backend accepts. */
const MAX_DAYS = 366

function PeriodPicker({
  range,
  onChange,
}: {
  range: LocalDateRangeParams
  onChange: (range: LocalDateRangeParams) => void
}) {
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState<DateRange>()
  const isSame = (other: LocalDateRangeParams) =>
    other.dateFrom === range.dateFrom && other.dateTo === range.dateTo

  return (
    <>
      <Popover
        open={open}
        onOpenChange={(next) => {
          setOpen(next)
          setPicked(undefined) // so the first click starts a new range
        }}
      >
        <PopoverTrigger
          aria-label="Dövrü seç"
          className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground hover:border-[#00B4CC]"
        >
          <CalendarDays size={15} className="text-muted-foreground" aria-hidden="true" />
          {format(parseISO(range.dateFrom), 'dd.MM.yyyy')} – {format(parseISO(range.dateTo), 'dd.MM.yyyy')}
        </PopoverTrigger>
        <PopoverContent align="end" className="w-auto rounded-xl p-2">
          <Calendar
            mode="range"
            locale={az}
            defaultMonth={parseISO(range.dateTo)}
            selected={picked}
            onSelect={setPicked}
            max={MAX_DAYS - 1}
            disabled={{ after: parseISO(lastDays(1).dateTo) }}
          />
          <button
            type="button"
            disabled={!picked?.from}
            onClick={() => {
              if (!picked?.from) return
              onChange({
                dateFrom: format(picked.from, 'yyyy-MM-dd'),
                dateTo: format(picked.to ?? picked.from, 'yyyy-MM-dd'),
              })
              setOpen(false)
            }}
            className="w-full rounded-lg bg-[#00B4CC] py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            Tətbiq et
          </button>
        </PopoverContent>
      </Popover>
      <div className="inline-flex rounded-xl border border-border bg-card p-1">
        {PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            aria-pressed={isSame(preset.range())}
            onClick={() => onChange(preset.range())}
            className={cn(
              'rounded-lg px-3 py-1.5 text-xs font-medium transition-colors',
              isSame(preset.range())
                ? 'bg-[#00B4CC] text-white'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {preset.label}
          </button>
        ))}
      </div>
    </>
  )
}

export function DashboardPage() {
  const [range, setRange] = useState(() => lastDays(30))
  const query = useDashboardV2SummaryQuery(range)
  const data = query.data

  const { finance, customers, subscriptions, qr } = data ?? {}
  const packageCards = data?.packageCards ?? []
  const obligationGyms = finance?.obligationGyms ?? []
  const dateTo = data?.dateTo
  const failed = new Set(data?.blockErrors)
  const incomeFailed = !finance || failed.has('income')
  const obligationFailed = !finance || failed.has('obligations')
  const netFailed = incomeFailed || obligationFailed
  const customersFailed = !customers || failed.has('customers')
  const obligationShare =
    finance && finance.totalIncome > 0 ? (finance.totalObligation / finance.totalIncome) * 100 : null

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-foreground">Dashboard</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">FitNest idarəetmə paneli</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <PeriodPicker range={range} onChange={setRange} />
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
          <button
            type="button"
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-2 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <Download size={14} />
            İxrac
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
                info="Uğurlu bank və taksit ödənişləri. FitCoin ilə tam ödənişlər daxil deyil."
                value={incomeFailed ? null : formatManat(finance.totalIncome)}
                change={<Change value={finance?.incomeDeltaPct} suffix="%" />}
                values={finance?.incomeSparkline}
                dateTo={dateTo}
                formatValue={formatManat}
              />
              <MetricCard
                title="Zallara öhdəlik"
                icon={Building2}
                color={COLOR.orange}
                info="Uğurlu QR girişlərə görə zallara hesablanmış məbləğ."
                value={obligationFailed ? null : formatManat(finance.totalObligation)}
                change={<Change value={finance?.obligationDeltaPct} suffix="%" invert />}
                values={finance?.obligationSparkline}
                dateTo={dateTo}
                formatValue={formatManat}
              />
              <MetricCard
                title="Xalis qalıq"
                icon={Banknote}
                color={COLOR.green}
                info="Ümumi gəlir çıxılsın zallara öhdəlik. Marja qalığın gəlirdəki payıdır."
                value={netFailed ? null : formatManat(finance.netBalance)}
                change={<Change value={finance?.netDeltaPct} suffix="%" />}
                note={netFailed ? undefined : `marja ${finance.marginPct.toFixed(1)}%`}
                values={finance?.netSparkline}
                dateTo={dateTo}
                formatValue={formatManat}
              />
            </div>
            {!netFailed && obligationGyms.length > 0 ? (
              <div className="grid gap-5 rounded-2xl border border-border bg-card p-5 lg:grid-cols-3 lg:gap-8">
                {obligationShare === null ? null : (
                  <div className="flex flex-col justify-center gap-3">
                    <p className="text-sm text-muted-foreground">
                      Gəlirin {obligationShare.toFixed(0)}%-i zallara gedir
                    </p>
                    <div style={{ '--metric': COLOR.orange } as CSSProperties}>
                      <Meter percent={obligationShare} />
                    </div>
                  </div>
                )}
                <ul className="grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2 lg:col-span-2">
                  {obligationGyms.map((gym) => (
                    <li key={gym.gymId} className="flex items-baseline justify-between gap-3">
                      <span className="min-w-0 truncate text-foreground">
                        {gym.gymName}{' '}
                        <span className="text-xs text-muted-foreground">
                          {formatCount(gym.qrCount)} giriş
                          {gym.primaryGymSelectors > 0
                            ? ` · ${formatCount(gym.primaryGymSelectors)} əsas zal`
                            : null}
                        </span>
                      </span>
                      <span className="shrink-0 font-medium text-foreground">
                        {formatManat(gym.amount)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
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
              <MetricCard
                title="Yeni qeydiyyatlar"
                icon={UserPlus}
                color={COLOR.violet}
                value={
                  !customers || failed.has('registrations') ? null : formatCount(customers.newRegistrations)
                }
                change={<Change value={customers?.newDeltaPct} suffix="%" />}
                values={customers?.newSparkline}
                dateTo={dateTo}
              />
              <MetricCard
                title="Aktiv istifadəçi"
                icon={BadgeCheck}
                color={COLOR.green}
                info="Aktiv və ya dondurulmuş abunəliyi olan müştərilər."
                value={customersFailed ? null : formatCount(customers.activeCustomers)}
                change={<Change value={customers?.activeDeltaPct} suffix="%" />}
                percent={
                  customersFailed || !customers.totalCustomers
                    ? 0
                    : (customers.activeCustomers / customers.totalCustomers) * 100
                }
              />
              <MetricCard
                title="Konversiya"
                icon={Percent}
                color={COLOR.cyan}
                info="Aktiv istifadəçilərin bütün müştərilərdəki payı. Dəyişiklik faiz bəndi ilə göstərilir."
                value={customersFailed ? null : `${customers.conversionPct.toFixed(1)}%`}
                change={<Change value={customers?.conversionDeltaPp} suffix=" f.b." />}
                percent={customersFailed ? 0 : customers.conversionPct}
              />
            </div>
          </Section>

          <Section title="Abunəliklər">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5 sm:max-xl:[&>:first-child]:col-span-2">
              <MetricCard
                title="Yeni abunəliklər"
                icon={Ticket}
                color={COLOR.violet}
                value={subscriptions ? formatCount(subscriptions.startedInPeriod) : null}
                change={<Change value={subscriptions?.startedDeltaPct} suffix="%" />}
                note={`son 7 gündə ${formatCount(subscriptions?.last7DaysCount)}`}
                values={subscriptions?.startedSparkline}
                dateTo={dateTo}
              />
              <MetricCard
                title="Aktiv"
                icon={CircleCheckBig}
                color={COLOR.green}
                href={customersHref({ status: 'ACTIVE' })}
                value={subscriptions ? formatCount(subscriptions.activeCount) : null}
                change={<Change value={subscriptions?.activeDelta} />}
                values={subscriptions?.activeSparkline}
                dateTo={dateTo}
              />
              <MetricCard
                title="Dondurulmuş"
                icon={Snowflake}
                color={COLOR.blue}
                href={customersHref({ status: 'FROZEN' })}
                value={subscriptions ? formatCount(subscriptions.frozenCount) : null}
                change={<Change value={subscriptions?.frozenDelta} invert />}
                values={subscriptions?.frozenSparkline}
                dateTo={dateTo}
              />
              <MetricCard
                title="Bitmiş"
                icon={Hourglass}
                color={COLOR.rose}
                href={customersHref({ status: 'FINISHED' })}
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
                <DurationSplit cards={packageCards} />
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

          <Section title="QR girişlər">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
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
              <AppQrCard title="Light Mode skan" icon={Sun} color={COLOR.orange} scans={qr?.light} dateTo={dateTo} />
              <AppQrCard title="Dark Mode skan" icon={Moon} color={COLOR.slate} scans={qr?.dark} dateTo={dateTo} />
            </div>
            <TopGymsTable gyms={data.topGyms ?? []} />
          </Section>
        </>
      ) : null}
    </div>
  )
}

function AppQrCard({
  scans,
  ...card
}: {
  title: string
  icon: LucideIcon
  color: string
  scans?: DashboardV2AppQr
  dateTo?: string
}) {
  return (
    <MetricCard
      {...card}
      info="Tətbiqi yükləmə QR kodunun bütün dövr üzrə skanları. Qrafik seçilmiş dövrün günlərini göstərir."
      value={scans ? formatCount(scans.total) : null}
      change={<Change value={scans?.deltaPct} suffix="%" />}
      note={`seçilmiş dövrdə ${formatCount(scans?.inPeriod)}`}
      values={scans?.sparkline}
    />
  )
}
