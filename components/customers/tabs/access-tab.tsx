'use client'

import { TablePagination } from '@/components/ui/table-pagination'
import { useState, useRef, useEffect, useMemo } from 'react'
import { ChevronDown, Check, Search } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useCustomerQrHistoryQuery } from '@/modules/customers/hooks/use-customers-query'
import type { QrHistoryItem } from '@/modules/customers/types/customer.types'
import { AdminDataTable, type AdminDataTableColumn } from '@/components/ui/admin-data-table'
import { StatusBadge } from '@/components/ui/status-badge'
import { useDebouncedValue } from '@/lib/hooks/use-debounced-value'

const PAGE_SIZE = 5

const FAILED_REASON_LABELS: Record<string, string> = {
  OUT_OF_WORKING_HOURS: 'İş saatlarından kənar',
  TOO_FAR_FROM_GYM:     'Zaldan uzaqdır',
  GYM_NOT_SUPPORTED:    'Zal dəstəklənmir',
  SUBSCRIPTION_EXPIRED: 'Abunəlik bitib',
  LIMIT_EXCEEDED:       'Limit dolub',
  WRONG_GYM:            'Yanlış zal',
  NO_ACTIVE_SUBSCRIPTION: 'Aktiv abunəlik yoxdur',
}

const SORT_OPTIONS = [
  { value: 'zal',      label: 'Zal',           api: 'gymName_asc' },
  { value: 'date',     label: 'Tarix aralığı', api: 'date_desc' },
  { value: 'result',   label: 'Nəticə',        api: 'status_asc' },
  { value: 'platform', label: 'Platforma',     api: 'platform_asc' },
]

function reasonLabel(item: QrHistoryItem): string {
  if (item.status === 'Uğurlu') return 'Uğurlu giriş'
  if (!item.failedReason) return '—'
  return FAILED_REASON_LABELS[item.failedReason] ?? item.failedReason
}

export function AccessTab({ userId }: { userId: string }) {
  const [search,   setSearch]   = useState('')
  const [sort,     setSort]     = useState('date')
  const [sortOpen, setSortOpen] = useState(false)
  const [page,     setPage]     = useState(1)
  const sortRef = useRef<HTMLDivElement>(null)

  const debounced = useDebouncedValue(search.trim())
  const { data, isLoading, isError } = useCustomerQrHistoryQuery(userId, {
    page,
    size: PAGE_SIZE,
    query: debounced,
    sort: SORT_OPTIONS.find((o) => o.value === sort)?.api,
  })

  useEffect(() => {
    function h(e: MouseEvent) {
      if (sortRef.current && !sortRef.current.contains(e.target as Node)) setSortOpen(false)
    }
    document.addEventListener('mousedown', h)
    return () => {
      document.removeEventListener('mousedown', h)
    }
  }, [])

  const rows = data?.items ?? []
  const currentSortLabel = SORT_OPTIONS.find((o) => o.value === sort)?.label ?? 'Sırala'

  const columns: AdminDataTableColumn<QrHistoryItem>[] = useMemo(
    () => [
      {
        id: 'datetime',
        label: 'Tarix / Saat',
        defaultWidth: 150,
        minWidth: 120,
        maxWidth: 200,
        render: (row) => (
          <span className="block truncate whitespace-nowrap" title={row.dateTime}>
            {row.dateTime}
          </span>
        ),
      },
      {
        id: 'gym',
        label: 'Zal Adı',
        defaultWidth: 180,
        minWidth: 140,
        maxWidth: 320,
        flex: true,
        render: (row) => (
          <span className="block truncate whitespace-nowrap" title={row.gymName}>
            {row.gymName}
          </span>
        ),
      },
      {
        id: 'result',
        label: 'Nəticə',
        defaultWidth: 130,
        minWidth: 100,
        maxWidth: 180,
        render: (row) => (
          <StatusBadge tone={row.status === 'Uğurlu' ? 'success' : 'danger'}>
            {row.status === 'Uğurlu' ? 'Təsdiqləndi' : 'Rədd edildi'}
          </StatusBadge>
        ),
      },
      {
        id: 'reason',
        label: 'Səbəb',
        defaultWidth: 180,
        minWidth: 120,
        maxWidth: 320,
        flex: true,
        render: (row) => {
          const label = reasonLabel(row)
          return (
            <span className="block truncate whitespace-nowrap" title={label}>
              {label}
            </span>
          )
        },
      },
      {
        id: 'platform',
        label: 'Platforma',
        defaultWidth: 130,
        minWidth: 100,
        maxWidth: 200,
        render: (row) => (
          <span className="block truncate whitespace-nowrap" title={row.platform}>
            {row.platform}
          </span>
        ),
      },
    ],
    [],
  )

  function handleSearch(val: string) {
    setSearch(val)
    setPage(1)
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex min-w-48 flex-1 items-center gap-2 rounded-lg border border-border bg-background px-3 py-2">
          <Search size={14} className="shrink-0 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => handleSearch(e.target.value)}
            placeholder="Zal adı üzrə axtarış..."
            className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
        </div>

        <div className="relative" ref={sortRef}>
          <button
            onClick={() => setSortOpen((p) => !p)}
            className="flex items-center gap-1.5 rounded-lg border border-border bg-background px-4 py-2 text-sm font-medium text-foreground hover:bg-secondary transition-colors"
          >
            {currentSortLabel}
            <ChevronDown size={14} className={cn('transition-transform', sortOpen && 'rotate-180')} />
          </button>
          {sortOpen && (
            <div className="absolute right-0 top-full z-50 mt-1 min-w-44 rounded-xl border border-border bg-card shadow-xl overflow-hidden">
              <p className="border-b border-border px-3 py-2 text-xs font-semibold text-muted-foreground">Sırala</p>
              {SORT_OPTIONS.map((o) => (
                <button
                  key={o.value}
                  onClick={() => { setSort(o.value); setSortOpen(false); setPage(1) }}
                  className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-sm text-foreground hover:bg-secondary transition-colors"
                >
                  {o.label}
                  {sort === o.value && <Check size={13} className="text-[#00B4CC] shrink-0" />}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {isError ? (
        <p className="py-8 text-center text-sm text-muted-foreground">Giriş tarixçəsi yüklənmədi.</p>
      ) : (
        <AdminDataTable
          storageKey="customer-access"
          columns={columns}
          rows={rows}
          getRowId={(row) => `${row.dateTime}-${row.gymName}-${row.platform}`}
          isLoading={isLoading}
          emptyTitle="Heç bir giriş qeydi tapılmadı."
        />
      )}

      <TablePagination total={data?.total ?? 0} page={page} perPage={PAGE_SIZE} onChange={setPage} />
    </div>
  )
}

