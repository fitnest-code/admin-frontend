'use client'

import { useEffect, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { ArrowLeft, Download, Search } from 'lucide-react'
import { cn } from '@/lib/utils'
import { CustomerPagination } from '@/components/customers/list/customer-list-table'
import { AdminDataTable, type AdminDataTableColumn } from '@/components/ui/admin-data-table'
import { SelectDropdown } from '@/components/ui/select-dropdown'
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
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<string>()
  const key = JSON.stringify([filters, q, sort])
  // A page number only means something for the filters it was chosen under.
  const [paging, setPaging] = useState({ key, page: 1 })
  const page = paging.key === key ? paging.page : 1

  useEffect(() => {
    const timer = window.setTimeout(() => setQ(text.trim()), 350)
    return () => window.clearTimeout(timer)
  }, [text])

  const params = { ...filters, q: q || undefined, sort }
  return {
    list,
    params,
    query: useDashboardListQuery<Row, Summary>(list, { ...params, page: page - 1, size: PAGE_SIZE }),
    page,
    setPage: (next: number) => setPaging({ key, page: next }),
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
  return (
    <div role="group" aria-label={label}>
      <SelectDropdown options={options} value={value} onChange={onChange} />
    </div>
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

export function Facts({ facts }: { facts: Array<{ label: string; value: string; note?: string }> }) {
  return (
    <dl className="flex flex-wrap gap-x-12 gap-y-4 rounded-2xl border border-border bg-card px-5 py-4">
      {facts.map(({ label, value, note }) => (
        <div key={label}>
          <dt className="text-xs text-muted-foreground">{label}</dt>
          <dd className="mt-0.5 text-xl font-semibold tracking-tight text-foreground">{value}</dd>
          {note ? <dd className="text-xs text-muted-foreground">{note}</dd> : null}
        </div>
      ))}
    </dl>
  )
}

export function Customer({ id, name, phone }: { id: number; name: string; phone?: string }) {
  return (
    <>
      <Link href={`/customers/${id}`} className="font-medium text-[#007f91] hover:underline">
        {name || `ID ${id}`}
      </Link>
      {phone ? <span className="block text-xs text-muted-foreground">{phone}</span> : null}
    </>
  )
}

function ExportButton({ list, params }: { list: 'payments' | 'refunds'; params: object }) {
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle')

  async function download() {
    setState('busy')
    try {
      const csv = await fetchDashboardCsv(list, params)
      // Reading the response drops the mark that tells Excel the file is UTF-8, so it is put back.
      const url = URL.createObjectURL(new Blob([`﻿${csv.replace(/^﻿/, '')}`], { type: 'text/csv;charset=utf-8' }))
      const link = document.createElement('a')
      link.href = url
      link.download = `${list}_${lastDays(1).dateTo}.csv`
      link.click()
      URL.revokeObjectURL(url)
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
      className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-2 text-sm font-medium text-foreground transition-colors hover:border-[#00B4CC] disabled:opacity-50"
    >
      <Download size={15} className="text-muted-foreground" aria-hidden="true" />
      {state === 'failed' ? 'Alınmadı, yenidən yoxla' : 'CSV yüklə'}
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
  const { list, params, query, page, setPage, text, setText } = state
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

      <div className="flex flex-wrap items-center gap-2">
        <label className="relative mr-auto w-full sm:w-72">
          <span className="sr-only">Axtar</span>
          <Search size={15} aria-hidden="true" className="absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Ad və ya telefon"
            className="w-full rounded-xl border border-border bg-card py-2 pr-3 pl-9 text-sm outline-none focus:border-[#00B4CC]"
          />
        </label>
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
        <div className={cn('transition-opacity', query.isPlaceholderData && 'opacity-60')}>
          <AdminDataTable
            storageKey={`dashboard-${list}`}
            columns={columns}
            rows={query.data?.content ?? []}
            getRowId={getRowId}
            rowNote={rowNote}
            isLoading={query.isLoading}
            emptyTitle="Nəticə yoxdur"
            emptyDescription="Dövrü və ya filtrləri dəyişin."
          />
          <CustomerPagination
            total={query.data?.totalElements ?? 0}
            page={page}
            perPage={PAGE_SIZE}
            onChange={setPage}
          />
        </div>
      )}
    </div>
  )
}
