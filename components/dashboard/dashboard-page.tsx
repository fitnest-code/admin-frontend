'use client'

import { TableEmptyState } from '@/components/ui/admin-data-table'
import { useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import Link from 'next/link'
import { format } from 'date-fns'
import {
  ArrowDown,
  BadgeCheck,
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
  Undo2,
  Users,
  Wallet,
  Building2,
  type LucideIcon,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { SelectDropdown } from '@/components/ui/select-dropdown'
import { Skeleton } from '@/components/ui/skeleton'
import { DateFilter } from './date-filter'
import { COLOR, formatCount, formatManat } from './format'
import { NetRemainder } from './net-remainder'
import { ObligationSplit } from './obligation-split'
import { Trend } from './trend'
import { lastDays, type DatePreset } from '@/modules/dashboard/period'
import { useDashboardV2SummaryQuery, useNewRegistrationsQuery } from '@/modules/dashboard/hooks'
import type {
  DashboardV2AppQr,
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

const REGISTRATION_PRESETS: DatePreset[] = ['TODAY', 'YESTERDAY', 'LAST_7_DAYS', 'LAST_30_DAYS', 'THIS_MONTH']

const TIER_COLOR: Record<string, string> = {
  bronze: '#b87333',
  silver: '#7c8797',
  gold: '#c08a00',
  platinum: '#52525b',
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
  kind,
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
  /** One line each; empty ones are left out */
  note?: Array<string | null>
  values?: number[] | null
  /** Bars for what happens on a day, a line for a running total */
  kind?: 'line' | 'bars'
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
        {value === null
          ? null
          : note?.filter(Boolean).map((line) => (
              <p key={line} className="mt-1 text-xs text-muted-foreground">{line}</p>
            ))}
      </div>
      {percent === undefined ? (
        <Trend
          values={value === null ? null : values}
          labels={dayLabels(dateTo, values?.length)}
          format={formatValue}
          kind={kind}
        />
      ) : (
        <div className="mt-auto px-5 pb-6">
          <Meter percent={percent} />
        </div>
      )}
    </CardShell>
  )
}

function href(path: string, filters: Record<string, string | number>): string {
  return `${path}?${new URLSearchParams(Object.entries(filters).map(([key, value]) => [key, String(value)]))}`
}

const ACTIVE_LIST = '/dashboard/subscriptions'

/** People who registered, over a period of its own: today until another one is picked. */
function NewRegistrationsCard() {
  const [range, setRange] = useState(() => lastDays(1))
  const { data, isError } = useNewRegistrationsQuery(range)
  return (
    <CardShell color={COLOR.violet}>
      <div className="flex flex-1 flex-col px-5 pt-5 pb-5">
        <div className="flex items-center justify-between gap-2">
          <CardTitle icon={UserPlus}>Yeni qeydiyyatlar</CardTitle>
          <DateFilter compact label="Qeydiyyat dövrü" range={range} onChange={setRange} presets={REGISTRATION_PRESETS} />
        </div>
        <p className="mt-3 text-3xl font-semibold tracking-tight text-foreground">
          {isError ? '—' : formatCount(data?.count)}
        </p>
        {isError ? <p className="mt-1 text-xs text-destructive">Yüklənmədi</p> : null}
        <Link
          href={href('/customers', { registrationFrom: range.dateFrom, registrationTo: range.dateTo })}
          className="mt-auto text-sm font-medium text-[var(--metric)] outline-none after:absolute after:inset-0 after:rounded-2xl hover:underline focus-visible:after:ring-2 focus-visible:after:ring-[var(--metric)]"
        >
          Siyahıya bax
        </Link>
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
      className="relative grid gap-5 rounded-2xl border border-border bg-card p-5 transition-colors duration-200 hover:border-[color-mix(in_srgb,var(--metric)_45%,var(--border))] lg:grid-cols-[auto_1fr_auto] lg:items-center lg:gap-10"
    >
      <div>
        <Link
          href={ACTIVE_LIST}
          className="text-sm text-muted-foreground outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:ring-2 focus-visible:after:ring-[var(--metric)]"
        >
          Bütün abunəliklər
        </Link>
        <div className="mt-1 flex items-center gap-3">
          <p className="text-3xl font-semibold tracking-tight text-foreground">{formatCount(total.activeCount)}</p>
          <Change value={total.delta} />
        </div>
      </div>
      <div className="flex flex-col gap-3">
        <div className="flex h-3 gap-0.5 overflow-hidden rounded-full bg-secondary" aria-hidden="true">
          {total.byDuration.map(({ months, share }, i) => (
            <div key={months} style={{ width: `${share}%`, background: DURATION_COLOR[i] }} />
          ))}
        </div>
        <ul className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          {total.byDuration.map(({ months, count, share }, i) => (
            <li key={months} className="flex items-center gap-2 text-muted-foreground">
              <span className="size-2.5 rounded-full" style={{ background: DURATION_COLOR[i] }} aria-hidden="true" />
              {months} ay
              <span className="font-medium text-foreground">{formatCount(count)}</span>
              <span className="text-xs">{share.toFixed(0)}%</span>
            </li>
          ))}
        </ul>
      </div>
      <dl className="space-y-1.5 text-sm lg:w-56">
        {facts.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="font-medium text-foreground">{value}</dd>
          </div>
        ))}
      </dl>
    </article>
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
          href={href(ACTIVE_LIST, { packageId: card.packageId })}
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
          {card.byDuration.map(({ months, count, share }) => (
            <li key={months}>
              <span className="block text-xs text-muted-foreground">{months} ay</span>
              <span className="font-medium">{formatCount(count)}</span>
              {count > 0 ? <span className="ml-1 text-xs text-muted-foreground">{share.toFixed(0)}%</span> : null}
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
      <div className="fn-table">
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
                <td colSpan={9}>
                  <TableEmptyState description="Seçilmiş dövr üçün zal girişi yoxdur." />
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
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
        <div>
          <h1 className="text-xl font-bold text-foreground">Dashboard</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">FitNest idarəetmə paneli</p>
        </div>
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
                note={[
                  refunds && refunds.count > 0
                    ? `o cümlədən −${formatManat(refunds.amount)} geri qaytarma (${formatCount(refunds.count)})`
                    : null,
                  finance && finance.pendingBnplAmount > 0
                    ? `taksit, köçürmə gözlənilir: ${formatManat(finance.pendingBnplAmount)}`
                    : null,
                ]}
                values={finance?.incomeSparkline}
                kind="bars"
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
                note={[
                  refunds
                    ? `${formatCount(refunds.count)} geri qaytarma${refunds.refundRatePct == null ? '' : `, ${refunds.refundRatePct.toFixed(1)}%`}`
                    : null,
                  refunds && refunds.pending.count > 0
                    ? `gözləyir: ${formatCount(refunds.pending.count)}, ${formatManat(refunds.pending.amount)}`
                    : null,
                ]}
                values={refunds?.sparkline}
                kind="bars"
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
                note={[
                  finance && finance.obligationFromRefundedCustomers > 0
                    ? `${formatManat(finance.obligationFromRefundedCustomers)} pulu qaytarılan müştərilərdən`
                    : null,
                ]}
                values={finance?.obligationSparkline}
                kind="bars"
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
                title="Konversiya"
                icon={Percent}
                color={COLOR.cyan}
                info="Seçilmiş dövrdə qeydiyyatdan keçənlərdən həmin dövrdə ödəniş edənlərin payı. Dəyişiklik faiz bəndi ilə göstərilir."
                value={customers?.conversionPct == null ? null : `${customers.conversionPct.toFixed(1)}%`}
                change={<Change value={customers?.conversionDeltaPp} suffix=" f.b." />}
                percent={customers?.conversionPct ?? 0}
              />
            </div>
          </Section>

          <Section title="Abunəliklər">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <MetricCard
                title="Son 7 gündə abunə"
                icon={Ticket}
                color={COLOR.violet}
                value={subscriptions ? formatCount(subscriptions.last7DaysCount) : null}
                note={[`seçilmiş dövrdə ${formatCount(subscriptions?.startedInPeriod)}`]}
                values={subscriptions?.startedSparkline}
                kind="bars"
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
                kind="bars"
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
                kind="bars"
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
                kind="bars"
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
      info="Tətbiqi yükləmə QR kodunun skanları. Zala girişlər bura daxil deyil."
      value={scans ? formatCount(scans.inPeriod) : null}
      change={<Change value={scans?.deltaPct} suffix="%" />}
      note={[`indiyədək cəmi ${formatCount(scans?.total)}`]}
      values={scans?.sparkline}
      kind="bars"
    />
  )
}
