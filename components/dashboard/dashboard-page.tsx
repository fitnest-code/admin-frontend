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
import { CONTROL } from '@/components/layout/header'
import { Skeleton } from '@/components/ui/skeleton'
import { DateFilter } from './date-filter'
import { COLOR, formatCount, formatManat } from './format'
import { NetRemainder } from './net-remainder'
import { ObligationSplit } from './obligation-split'
import { CampaignReportCard } from './campaign-report'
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

/** All plans together: the total and its three headline facts. */
function AllPackagesCard({ total }: { total: DashboardV2PackagesTotal }) {
  const facts = [
    ['Son 7 gündə alınan', formatCount(total.newLast7Days)],
    ['30 gündə bitir', formatCount(total.endingIn30Days)],
    ['Dövr üzrə gəlir', total.revenue == null ? '—' : formatManat(total.revenue)],
  ]
  return (
    <article
      style={{ '--metric': COLOR.cyan } as CSSProperties}
      className="group relative flex flex-col gap-5 rounded-2xl border border-border bg-card p-5 transition-colors duration-200 hover:border-[color-mix(in_srgb,var(--metric)_60%,transparent)] hover:bg-[color-mix(in_srgb,var(--metric)_5%,var(--card))] lg:flex-row lg:items-center lg:justify-between"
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
      <dl className="grid grid-cols-3 divide-x divide-border">
        {facts.map(([label, value]) => (
          <div key={label} className="px-4 first:pl-0 last:pr-0 lg:px-8">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="mt-1 text-xl font-semibold text-foreground tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </article>
  )
}

/** One plan: how many are active, and its share of all active subscriptions. */
function PackageCard({ card }: { card: DashboardV2PackageCard }) {
  const tier = planTier(card.packageName || '')
  return (
    <CardShell color={TIER_COLOR[(card.packageName || '').toLowerCase()] ?? COLOR.cyan}>
      <div className="flex flex-1 flex-col p-5">
        <CardTitle
          icon={Medal}
          mark={tier ? <PlanMark tier={tier} /> : undefined}
          href={href(ACTIVE_LIST, { packageId: card.packageId })}
        >
          {card.packageName}
        </CardTitle>
        <div className="mt-3 flex items-center gap-3">
          <p className="text-3xl font-semibold tracking-tight text-[#14234b] dark:text-white">
            {formatCount(card.activeCount)}
          </p>
          <Change value={card.activeDelta} />
        </div>
        <div className="mt-auto pt-5">
          <div className="flex items-baseline justify-between text-xs">
            <span className="text-muted-foreground">Ümumi payı</span>
            <span className="font-medium text-foreground tabular-nums">{card.sharePct.toFixed(0)}%</span>
          </div>
          <div className="mt-2 h-1.5 rounded-full bg-[color-mix(in_srgb,var(--metric)_15%,transparent)]" aria-hidden="true">
            <div className="h-full rounded-full bg-[var(--metric)]" style={{ width: `${Math.min(card.sharePct, 100)}%` }} />
          </div>
        </div>
      </div>
    </CardShell>
  )
}

/** Cell shade: the plan's own colour, darker for a bigger share of its row. */
function shareTint(color: string, share: number): string {
  return `color-mix(in srgb, ${color} ${Math.round(6 + share * 0.55)}%, transparent)`
}

type MatrixMode = 'count' | 'share'

const MATRIX_TABLE = 'w-full min-w-[560px] table-fixed border-separate border-spacing-x-1.5 border-spacing-y-1.5 text-sm'

const MATRIX_MODES: Array<[MatrixMode, string]> = [
  ['count', 'Say'],
  ['share', 'Faiz'],
]

/** Say / Faiz switch: the white pill slides to the picked side. */
function MatrixModeSwitch({ mode, onChange }: { mode: MatrixMode; onChange?: (mode: MatrixMode) => void }) {
  return (
    <div role="group" aria-label="Göstərilən dəyər" className="relative grid grid-cols-2 rounded-lg bg-secondary p-0.5">
      <span
        aria-hidden="true"
        className={cn(
          'absolute inset-y-0.5 left-0.5 w-[calc(50%-2px)] rounded-md bg-card shadow-sm transition-transform duration-300 ease-out motion-reduce:transition-none',
          mode === 'share' && 'translate-x-full',
        )}
      />
      {MATRIX_MODES.map(([key, label]) => (
        <button
          key={key}
          type="button"
          aria-pressed={mode === key}
          disabled={!onChange}
          onClick={() => onChange?.(key)}
          className={cn(
            'relative h-7 min-w-12 rounded-md px-3 text-xs font-medium transition-colors duration-300',
            mode === key ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

/** Plans down, lengths across: how long people bought each plan for. One number per cell. */
function DurationMatrix({ cards, total }: { cards: DashboardV2PackageCard[]; total: DashboardV2PackagesTotal | null }) {
  const [mode, setMode] = useState<MatrixMode>('count')
  const months = [...new Set([...(total?.byDuration ?? []), ...cards.flatMap((c) => c.byDuration)].map((d) => d.months))].sort((a, b) => a - b)
  const show = (d?: { count: number; share: number }) =>
    mode === 'count' ? formatCount(d?.count ?? 0) : `${(d?.share ?? 0).toFixed(0)}%`

  return (
    <div className="rounded-2xl border border-border bg-card">
      <div className="flex items-center justify-between gap-3 px-5 pt-5 pb-3">
        <h3 className="text-sm text-muted-foreground" title="Rəng paketin daxilindəki payı göstərir">
          Müddət üzrə bölgü
        </h3>
        <MatrixModeSwitch mode={mode} onChange={setMode} />
      </div>
      <div className="overflow-x-auto px-5 pb-4">
        <table className={MATRIX_TABLE}>
          <thead>
            <tr className="text-xs text-muted-foreground">
              <th className="w-40 py-1 text-left font-normal">Paket</th>
              {months.map((m) => (
                <th key={m} className="py-1 text-center font-normal">{m} ay</th>
              ))}
              <th className="w-20 py-1 text-right font-normal">Cəmi</th>
            </tr>
          </thead>
          <tbody>
            {cards.map((card) => {
              const tier = planTier(card.packageName || '')
              const color = TIER_COLOR[(card.packageName || '').toLowerCase()] ?? COLOR.cyan
              return (
                <tr key={card.packageId}>
                  <th scope="row" className="py-0.5 text-left font-medium text-foreground">
                    <span className="flex items-center gap-2.5">
                      {tier ? <PlanMark tier={tier} className="size-7 rounded-lg" /> : null}
                      {card.packageName}
                    </span>
                  </th>
                  {months.map((m) => {
                    const d = card.byDuration.find((x) => x.months === m)
                    return (
                      <td
                        key={m}
                        className="h-11 rounded-lg text-center font-semibold text-foreground tabular-nums"
                        style={{ background: shareTint(color, d?.share ?? 0) }}
                        title={`${card.packageName}, ${m} ay: ${formatCount(d?.count ?? 0)} (${(d?.share ?? 0).toFixed(0)}%)`}
                      >
                        {show(d)}
                      </td>
                    )
                  })}
                  <td className="text-right font-semibold text-foreground tabular-nums">
                    {mode === 'count' ? formatCount(card.activeCount) : `${card.sharePct.toFixed(0)}%`}
                  </td>
                </tr>
              )
            })}
          </tbody>
          {total ? (
            <tfoot>
              <tr className="text-muted-foreground">
                <th scope="row" className="pt-2 text-left text-xs font-normal">Cəmi</th>
                {months.map((m) => (
                  <td key={m} className="pt-2 text-center font-medium tabular-nums">
                    {show(total.byDuration.find((x) => x.months === m))}
                  </td>
                ))}
                <td className="pt-2 text-right font-semibold text-foreground tabular-nums">
                  {mode === 'count' ? formatCount(total.activeCount) : '100%'}
                </td>
              </tr>
            </tfoot>
          ) : null}
        </table>
      </div>
    </div>
  )
}

function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <div className="flex min-h-10 flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-foreground">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

const CARD_SKELETON = 'rounded-2xl border border-border bg-card'

/** Icon tile and title, as in CardTitle. */
function TitleSkeleton() {
  return (
    <div className="flex items-center gap-2.5">
      <Skeleton className="size-9 rounded-xl" />
      <Skeleton className="h-4 w-28" />
    </div>
  )
}

/** Value and change chip, as in MetricCard. */
function ValueSkeleton() {
  return (
    <div className="mt-3 flex items-center gap-3">
      <Skeleton className="h-9 w-32" />
      <Skeleton className="h-[22px] w-14 rounded-[6px]" />
    </div>
  )
}

function MetricCardSkeleton() {
  return (
    <div className={cn(CARD_SKELETON, 'flex min-h-48 flex-col overflow-hidden')}>
      <div className="px-5 pt-5 pb-3">
        <TitleSkeleton />
        <ValueSkeleton />
      </div>
      <Skeleton className="mt-auto h-16 rounded-none opacity-60" />
    </div>
  )
}

/** Same card, with the period chips of NewRegistrationsCard. */
function RegistrationsCardSkeleton() {
  return (
    <div className={cn(CARD_SKELETON, 'flex min-h-48 flex-col p-5')}>
      <TitleSkeleton />
      <Skeleton className="mt-3 h-9 w-24" />
      <div className="mt-auto flex gap-1 pt-4">
        {REGISTRATION_PRESETS.map(([key]) => (
          <Skeleton key={key} className="h-7 flex-1 rounded-[6px]" />
        ))}
      </div>
    </div>
  )
}

function PackageCardSkeleton() {
  return (
    <div className={cn(CARD_SKELETON, 'flex min-h-48 flex-col p-5')}>
      <TitleSkeleton />
      <ValueSkeleton />
      <div className="mt-auto flex flex-col gap-2 pt-5">
        <div className="flex justify-between">
          <Skeleton className="h-3 w-16" />
          <Skeleton className="h-3 w-8" />
        </div>
        <Skeleton className="h-1.5 rounded-full" />
      </div>
    </div>
  )
}

/** Same header, table and spacing as DurationMatrix, so nothing moves when data arrives. */
function DurationMatrixSkeleton() {
  return (
    <div className="rounded-2xl border border-border bg-card">
      <div className="flex items-center justify-between gap-3 px-5 pt-5 pb-3">
        <Skeleton className="my-0.5 h-4 w-32" />
        <Skeleton className="h-8 w-[104px] rounded-lg" />
      </div>
      <div className="overflow-x-auto px-5 pb-4">
        <table className={MATRIX_TABLE}>
          <thead>
            <tr>
              <th className="w-40 py-1"><Skeleton className="my-0.5 h-3 w-10" /></th>
              {[0, 1, 2, 3].map((i) => (
                <th key={i} className="py-1"><Skeleton className="mx-auto my-0.5 h-3 w-8" /></th>
              ))}
              <th className="w-20 py-1"><Skeleton className="my-0.5 ml-auto h-3 w-8" /></th>
            </tr>
          </thead>
          <tbody>
            {[0, 1, 2, 3].map((row) => (
              <tr key={row}>
                <th className="py-0.5">
                  <span className="flex items-center gap-2.5">
                    <Skeleton className="size-7 rounded-lg" />
                    <Skeleton className="h-4 w-16" />
                  </span>
                </th>
                {[0, 1, 2, 3].map((i) => (
                  <td key={i} className="h-11 p-0"><Skeleton className="h-11 rounded-lg" /></td>
                ))}
                <td><Skeleton className="ml-auto h-4 w-8" /></td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th className="pt-2"><Skeleton className="my-1 h-3 w-10" /></th>
              {[0, 1, 2, 3].map((i) => (
                <td key={i} className="pt-2"><Skeleton className="mx-auto my-0.5 h-4 w-8" /></td>
              ))}
              <td className="pt-2"><Skeleton className="my-0.5 ml-auto h-4 w-8" /></td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  )
}

function SectionSkeleton({ action, children }: { action?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex min-h-10 flex-wrap items-center justify-between gap-3">
        <Skeleton className="h-5 w-28" />
        {action}
      </div>
      {children}
    </div>
  )
}

const NO_GYMS: DashboardV2TopGym[] = []

/** The filters stay usable while loading, in the same place as on the loaded page. */
function DashboardSkeleton({ toolbar }: { toolbar: ReactNode }) {
  return (
    <div className="flex flex-col gap-8">
      <span role="status" className="sr-only">Yüklənir</span>
      <SectionSkeleton action={toolbar}>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <MetricCardSkeleton key={i} />
          ))}
        </div>
        {/* NetRemainder: title, value, legend and a 16rem chart */}
        <div className={cn(CARD_SKELETON, 'overflow-hidden p-5 lg:p-6')}>
          <Skeleton className="h-4 w-24" />
          <Skeleton className="mt-2 h-10 w-44" />
          <div className="mt-6 flex gap-5">
            <Skeleton className="h-3 w-32" />
            <Skeleton className="h-3 w-32" />
          </div>
          <Skeleton className="-mx-5 -mb-5 mt-4 h-64 rounded-none opacity-60 lg:-mx-6 lg:-mb-6" />
        </div>
        {/* ObligationSplit: one bar and a two-column legend */}
        <div className={cn(CARD_SKELETON, 'p-5 lg:px-6')}>
          <Skeleton className="ml-auto mb-3 h-4 w-20" />
          <Skeleton className="h-7 w-full" />
          <div className="mt-4 grid gap-x-8 gap-y-3 lg:grid-cols-2">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-5 w-full" />
            ))}
          </div>
        </div>
      </SectionSkeleton>

      <SectionSkeleton>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCardSkeleton />
          <RegistrationsCardSkeleton />
          <MetricCardSkeleton />
          <MetricCardSkeleton />
        </div>
      </SectionSkeleton>

      <SectionSkeleton>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <MetricCardSkeleton key={i} />
          ))}
        </div>
      </SectionSkeleton>

      <SectionSkeleton>
        {/* AllPackagesCard */}
        <div className={cn(CARD_SKELETON, 'flex flex-col gap-5 p-5 lg:flex-row lg:items-center lg:justify-between')}>
          <div>
            <TitleSkeleton />
            <ValueSkeleton />
          </div>
          <div className="grid grid-cols-3 gap-8">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex flex-col gap-2">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-6 w-12" />
              </div>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <PackageCardSkeleton key={i} />
          ))}
        </div>
        <DurationMatrixSkeleton />
      </SectionSkeleton>

      <TopGymsTable gyms={NO_GYMS} loading />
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
function TopGymsTable({ gyms, loading = false }: { gyms: DashboardV2TopGym[]; loading?: boolean }) {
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
      id: 'gymName', label: GYM_COLUMNS.gymName, defaultWidth: 200, minWidth: 140, ...sortable('gymName'),
      render: (gym) => <span className="block truncate" title={gym.gymName}>{gym.gymName}</span>,
    },
    { id: 'category', label: GYM_COLUMNS.category, defaultWidth: 120, minWidth: 100, ...sortable('category'), render: (gym) => (gym.category ? <span className="block truncate">{gym.category}</span> : <span className="text-muted-foreground">—</span>) },
    { id: 'packages', label: GYM_COLUMNS.packages, defaultWidth: 110, minWidth: 95, ...sortable('packages'), render: (gym) => (gym.packages ? <span className="block truncate">{gym.packages}</span> : <span className="text-muted-foreground">—</span>) },
    { id: 'qrCount', label: GYM_COLUMNS.qrCount, defaultWidth: 120, minWidth: 120, ...sortable('qrCount'), render: (gym) => <span className="tabular-nums">{formatCount(gym.qrCount)}</span> },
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
        isLoading={loading}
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

  const toolbar = (
    <div className="flex flex-wrap items-center gap-2">
      <DateFilter range={range} onChange={setRange} />
      <button
        type="button"
        onClick={() => query.refetch()}
        className={cn(CONTROL, 'gap-2 px-3.5 text-sm font-medium')}
      >
        <RefreshCw
          size={15}
          className={cn(query.isFetching && 'animate-spin motion-reduce:animate-none')}
          aria-hidden="true"
        />
        Yenilə
      </button>
    </div>
  )

  return (
    <div className="flex flex-col gap-8">
      {/* The sidebar already names the page; the heading stays for screen readers. */}
      <h1 className="sr-only">Dashboard</h1>
      {/* With data or a skeleton the filters sit on the first section's heading row. */}
      {data || query.isLoading ? null : <div className="flex justify-end">{toolbar}</div>}

      {failed.size > 0 ? (
        <p className="text-xs text-amber-700">
          Yüklənmədi: {[...failed].map((block) => FAILED_LABEL[block] ?? block).join(', ')}
        </p>
      ) : null}

      {query.isError ? (
        <p className="text-sm text-destructive">Dashboard məlumatı yüklənmədi</p>
      ) : null}
      {query.isLoading ? <DashboardSkeleton toolbar={toolbar} /> : null}

      {data ? (
        <>
          <Section title="Maliyyə" action={toolbar}>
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
            <CampaignReportCard range={range} />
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
                <DurationMatrix cards={packageCards} total={data.packagesTotal} />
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
