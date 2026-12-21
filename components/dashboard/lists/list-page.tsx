'use client'

import { useDebouncedValue } from '@/lib/hooks/use-debounced-value'
import { downloadBlob } from '@/lib/download'
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { ArrowLeft, ArrowUpRight, Download, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { mediaSrc } from '@/lib/media'
import { CustomerPagination } from '@/components/customers/list/customer-list-table'
import { CONTROL } from '@/components/layout/header'
import { AdminDataTable, type AdminDataTableColumn } from '@/components/ui/admin-data-table'
import { FilterMenu, ListSearch } from '@/components/ui/list-toolbar'
import { PlanBadge } from '@/components/subscriptions/plan-face'
import { TrendLine } from '@/components/ui/trend-line'
import { fetchDashboardCsv, type DashboardListName } from '@/modules/dashboard/api'
import { useDashboardListQuery } from '@/modules/dashboard/hooks'
import { lastDays, type LocalDateRangeParams } from '@/modules/dashboard/period'
import { DateFilter } from '../date-filter'

const PAGE_SIZE = 20
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/

export const ALL = 'ALL'

export const PROVIDER_OPTIONS = [
  { value: ALL, label: 'Bütün ödəniş üsulları' },
  { value: 'EPOINT', label: 'Epoint' },
  { value: 'ABB', label: 'ABB' },
  { value: 'BOB', label: 'Bank of Baku' },
  { value: 'KAPITAL', label: 'Kapital Bank' },
  { value: 'ABB_BNPL', label: 'ABB hissə-hissə' },
  { value: 'KAPITAL_BOL_ODE,BIRBANK_BOL_ODE', label: 'Birbank Böl Ödə' },
]

/** Values of a dropdown as a request parameter; one option may stand for several, "ALL" for none. */
export function chosen(value: string): string[] | undefined {
  return value === ALL ? undefined : value.split(',')
}

/** The dashboard passes its period on, so a list adds up to the card it was opened from. */
export function useUrlRange() {
  const params = useSearchParams()
  const dateFrom = params.get('dateFrom') ?? ''
  const dateTo = params.get('dateTo') ?? ''
  return useState<LocalDateRangeParams>(() =>
    ISO_DAY.test(dateFrom) && ISO_DAY.test(dateTo) ? { dateFrom, dateTo } : lastDays(30),
  )
}

/** Search, sorting and paging shared by the lists; `filters` are the list's own request parameters. */
export function useDashboardList<Row, Summary>(list: DashboardListName, filters: object) {
  const [text, setText] = useState('')
  const [sort, setSort] = useState<string>()
  const [perPage, setPerPage] = useState(PAGE_SIZE)
  const q = useDebouncedValue(text.trim())
  const key = JSON.stringify([filters, q, sort])
  // A page number only means something for the filters it was chosen under.
  const [paging, setPaging] = useState({ key, page: 1 })
  const page = paging.key === key ? paging.page : 1

  const params = { ...filters, q: q || undefined, sort }
  return {
    list,
    params,
    query: useDashboardListQuery<Row, Summary>(list, { ...params, page: page - 1, size: perPage }),
    /** Changes when the filters, search or sort do: a page or a ticked row belongs to one of these. */
    key,
    page,
    setPage: (next: number) => setPaging({ key, page: next }),
    perPage,
    setPerPage: (next: number) => {
      setPerPage(next)
      setPaging({ key, page: 1 })
    },
    text,
    setText,
    /** Header props for a column the backend can sort by */
    sortBy: (field: string) => ({
      sortable: true,
      sortState: sort === `${field}_asc` ? ('asc' as const) : sort === `${field}_desc` ? ('desc' as const) : ('none' as const),
      onSort: () => setSort(sort === `${field}_desc` ? `${field}_asc` : `${field}_desc`),
    }),
  }
}

export function Filter({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: Array<{ value: string; label: string }>
  value: string
  onChange: (value: string) => void
}) {
  // The house filter menu adds its own "all" row, so ALL becomes its empty choice.
  return (
    <FilterMenu
      label={label}
      options={options.filter((option) => option.value !== ALL)}
      selected={value === ALL ? null : value}
      onChange={(next) => onChange(next ?? ALL)}
    />
  )
}

export function Tabs({
  tabs,
  value,
  onChange,
}: {
  tabs: Array<{ value: string; label: string; count?: number; note?: string }>
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div className="flex gap-6 overflow-x-auto overflow-y-hidden border-b border-border">
      {tabs.map((tab) => (
        <button
          key={tab.value}
          type="button"
          aria-pressed={tab.value === value}
          onClick={() => onChange(tab.value)}
          className={cn(
            'flex shrink-0 items-baseline gap-2 border-b-2 px-0.5 pb-2.5 text-sm transition-colors',
            tab.value === value
              ? 'border-[#00B4CC] font-medium text-foreground'
              : 'border-transparent text-muted-foreground hover:text-foreground',
          )}
        >
          {tab.label}
          {tab.count == null ? null : <span className="tabular-nums">{tab.count}</span>}
          {tab.note ? <span className="text-xs font-normal text-emerald-700">{tab.note}</span> : null}
        </button>
      ))}
    </div>
  )
}

export type Fact = { label: string; value: string; note?: string; icon?: LucideIcon; color?: string; trend?: number[]; trendEnd?: string }

/** The list's totals as the house stat cards (.fn-stat) with their trend line, without their click and count-up. */
export function Facts({ facts }: { facts: Fact[] }) {
  return (
    <dl className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
      {facts.map(({ label, value, note, icon: Icon, color = '#00b4cc', trend, trendEnd }) => (
        <div key={label} className="fn-stat cursor-default" style={{ '--stat': color } as CSSProperties}>
          <dt className="fn-stat-label">
            {Icon ? (
              <span aria-hidden="true" className="fn-stat-icon">
                <Icon size={16} strokeWidth={1.8} />
              </span>
            ) : null}
            {label}
          </dt>
          <dd className="fn-stat-value">{value}</dd>
          {note ? <dd className="-mt-1 text-xs text-muted-foreground">{note}</dd> : null}
          {trend ? (
            <dd className="contents">
              <TrendLine values={trend} end={trendEnd} />
            </dd>
          ) : null}
        </div>
      ))}
    </dl>
  )
}

/** Every list cell shares one look: the table's own text, and a smaller second line in the same colour. */
export function TwoLine({ main, sub }: { main: ReactNode; sub?: ReactNode }) {
  return (
    <span className="block leading-tight">
      <span className="block tabular-nums">{main}</span>
      {sub ? <span className="mt-0.5 block text-xs">{sub}</span> : null}
    </span>
  )
}

/** An empty cell. */
export const Empty = () => <span className="text-muted-foreground">—</span>

/** The plan's metal chip with its length inside, as in the Böl Ödə list. */
export function PlanCell({ id, name, months }: { id: number; name: string | null; months: number | null }) {
  if (!name) return <Empty />
  return <PlanBadge id={id} name={name} months={months ?? undefined} monthsLabel={months ? `${months} ay` : undefined} />
}

/** "Aysel Məmmədova" -> "AM"; "ID" when there is no name. */
function initials(name: string): string {
  const letters = name.trim().split(/\s+/).filter((part) => /\p{L}/u.test(part[0] ?? '')).slice(0, 2).map((part) => part[0]?.toLocaleUpperCase('az') ?? '')
  return letters.join('') || 'ID'
}

/**
 * A person (or a gym) as a link to their page: a tile with initials or `imageUrl`, the name and the id;
 * on hover the tile turns solid and an arrow slides in.
 */
export function Customer({ id, name, href = `/customers/${id}`, title = 'Müştəri səhifəsini aç', imageUrl }: { id: number; name: string; href?: string; title?: string; imageUrl?: string | null }) {
  const [broken, setBroken] = useState(false)
  const src = broken ? undefined : mediaSrc(imageUrl)
  return (
    <Link
      href={href}
      title={title}
      onClick={(event) => event.stopPropagation()}
      className="group/customer -my-1 -ml-1.5 inline-flex max-w-full items-center gap-2.5 rounded-[8px] py-1 pr-2.5 pl-1.5 transition-colors duration-150 outline-none hover:bg-[#00b4cc]/[0.07] focus-visible:ring-2 focus-visible:ring-[#00b4cc]/40"
    >
      {/* On hover the tile turns solid and its initials give way to an arrow, so the cell needs no extra width. */}
      <span
        aria-hidden="true"
        className="relative flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-[6px] bg-[#00b4cc]/12 text-xs font-semibold text-[#008799] transition-colors duration-150 group-hover/customer:bg-[#00b4cc] group-hover/customer:text-white group-focus-visible/customer:bg-[#00b4cc] group-focus-visible/customer:text-white"
      >
        <span className="transition-all duration-150 group-hover/customer:scale-75 group-hover/customer:opacity-0 group-focus-visible/customer:opacity-0">
          {initials(name)}
        </span>
        {src ? (
          // Small and lazy: only the rows on screen load their picture; a broken one falls back to initials.
          <img
            src={src}
            alt=""
            loading="lazy"
            decoding="async"
            onError={() => setBroken(true)}
            className="absolute inset-0 size-full object-cover transition-opacity duration-150 group-hover/customer:opacity-0 group-focus-visible/customer:opacity-0"
          />
        ) : null}
        <ArrowUpRight
          size={16}
          strokeWidth={2.2}
          className="absolute -translate-x-1 translate-y-1 opacity-0 transition-all duration-150 group-hover/customer:translate-x-0 group-hover/customer:translate-y-0 group-hover/customer:opacity-100 group-focus-visible/customer:translate-x-0 group-focus-visible/customer:translate-y-0 group-focus-visible/customer:opacity-100"
        />
      </span>
      <span className="min-w-0 leading-tight">
        <span className="block truncate">{name || 'Adsız müştəri'}</span>
        <span className="mt-0.5 block text-xs tabular-nums">ID {id}</span>
      </span>
    </Link>
  )
}

function ExportButton({ list, params, label = 'CSV yüklə' }: { list: 'payments' | 'refunds'; params: object; label?: string }) {
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle')

  async function download() {
    setState('busy')
    try {
      const csv = await fetchDashboardCsv(list, params)
      // Reading the response drops the mark that tells Excel the file is UTF-8, so it is put back.
      downloadBlob(`${list}_${lastDays(1).dateTo}.csv`, `\uFEFF${csv.replace(/^\uFEFF/, '')}`, 'text/csv;charset=utf-8')
      setState('idle')
    } catch {
      setState('failed')
    }
  }

  return (
    <button
      type="button"
      disabled={state === 'busy'}
      onClick={download}
      className={cn(CONTROL, 'gap-2 px-3.5 text-sm font-medium disabled:opacity-50')}
    >
      <Download size={15} aria-hidden="true" />
      {state === 'failed' ? 'Alınmadı, yenidən yoxla' : label}
    </button>
  )
}

export function ListPage<Row, Summary>({
  title,
  state,
  range,
  onRangeChange,
  filters,
  columns,
  getRowId,
  rowNote,
  children,
}: {
  title: string
  state: ReturnType<typeof useDashboardList<Row, Summary>>
  range?: LocalDateRangeParams
  onRangeChange?: (range: LocalDateRangeParams) => void
  filters: ReactNode
  columns: AdminDataTableColumn<Row>[]
  getRowId: (row: Row) => number
  rowNote?: (row: Row) => ReactNode
  /** Totals and tabs above the table */
  children: ReactNode
}) {
  const { list, params, query, page, setPage, perPage, setPerPage, text, setText } = state
  const rows = query.data?.content ?? []
  // Ticked rows belong to the filters they were ticked under; changing those clears them.
  const [ticked, setTicked] = useState<{ key: string; ids: Set<number> }>({ key: state.key, ids: new Set() })
  const ids = ticked.key === state.key ? ticked.ids : new Set<number>()
  const setIds = (next: Set<number>) => setTicked({ key: state.key, ids: next })
  const pageIds = rows.map(getRowId)
  const allOnPage = pageIds.length > 0 && pageIds.every((id) => ids.has(id))
  const exportable = list !== 'subscriptions'
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Link
            href="/"
            aria-label="Dashboard-a qayıt"
            className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <ArrowLeft size={18} aria-hidden="true" />
          </Link>
          <h1 className="text-xl font-bold text-foreground">{title}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {range && onRangeChange ? <DateFilter range={range} onChange={onRangeChange} /> : null}
          {list === 'subscriptions' ? null : <ExportButton list={list} params={params} />}
        </div>
      </div>

      {children}

      <div className="flex flex-wrap items-center gap-3">
        <ListSearch value={text} onChange={setText} placeholder="Ad, telefon və ya ID" />
        {filters}
      </div>

      {query.isError ? (
        <p className="text-sm text-destructive">
          Siyahı yüklənmədi.{' '}
          <button type="button" onClick={() => query.refetch()} className="font-medium underline">
            Yenidən yoxla
          </button>
        </p>
      ) : (
        <div className={cn('flex flex-col gap-5 transition-opacity', query.isPlaceholderData && 'opacity-60')}>
          <AdminDataTable
            storageKey={`dashboard-${list}-v2`}
            columns={columns}
            rows={rows}
            getRowId={getRowId}
            rowNote={rowNote}
            isLoading={query.isLoading}
            emptyTitle="Nəticə yoxdur"
            emptyDescription="Dövrü və ya filtrləri dəyişin."
            selection={
              exportable
                ? {
                    headerChecked: allOnPage,
                    headerIndeterminate: !allOnPage && pageIds.some((id) => ids.has(id)),
                    onToggleAll: () => {
                      const next = new Set(ids)
                      pageIds.forEach((id) => (allOnPage ? next.delete(id) : next.add(id)))
                      setIds(next)
                    },
                    isRowSelected: (id) => ids.has(Number(id)),
                    onToggleRow: (id) => {
                      const next = new Set(ids)
                      if (!next.delete(Number(id))) next.add(Number(id))
                      setIds(next)
                    },
                  }
                : undefined
            }
            selectedCount={ids.size}
            selectedLabel={`${ids.size} ${list === 'refunds' ? 'geri qaytarma' : 'ödəniş'} seçildi`}
            onClearSelection={() => setIds(new Set())}
            selectionActions={
              exportable ? (
                <ExportButton list={list} params={{ ...params, ids: [...ids] }} label="Seçilənləri CSV yüklə" />
              ) : undefined
            }
          />
          <CustomerPagination
            total={query.data?.totalElements ?? 0}
            page={page}
            perPage={perPage}
            onChange={setPage}
            onPerPageChange={setPerPage}
          />
        </div>
      )}
    </div>
  )
}
