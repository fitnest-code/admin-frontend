'use client'

import { useMemo, useState } from 'react'
import { DateTimeCell } from '@/components/ui/date-time-cell'
import Image from 'next/image'
import { downloadBlob } from '@/lib/download'
import { toCsv } from '@/lib/csv'
import { TablePagination } from '@/components/ui/table-pagination'
import { CountBone } from '../customer-skeletons'
import { ListSearch, SortMenu } from '@/components/ui/list-toolbar'
import { AdminDataTable, TableEmptyState, type AdminDataTableColumn } from '@/components/ui/admin-data-table'
import { StatusBadge } from '@/components/ui/status-badge'
import { AlertCircle } from 'lucide-react'
import { useCustomerQrHistoryQuery } from '@/modules/customers/hooks/use-customers-query'
import type { QrHistoryItem } from '@/modules/customers/types/customer.types'
import { useDebouncedValue } from '@/lib/hooks/use-debounced-value'

const PAGE_SIZE = 10
const CARD = 'flex flex-col gap-4 rounded-[12px] border border-[#ececed] bg-white p-4 sm:p-5'

// Every reason catalog/order write to gym_entrance_history.reason.
const REASONS: Record<string, string> = {
  OUTSIDE_HOURS: 'Paketin giriş saatlarından kənar',
  TIME_ACCESS_DENIED: 'Paketin giriş saatlarından kənar',
  GYM_CLOSED: 'Zal bağlı idi',
  TIER: 'Paket bu zala daxil deyil',
  PACKAGE_NOT_INCLUDED: 'Paket bu zala daxil deyil',
  GYM_NOT_SUPPORTED: 'Paket bu zala daxil deyil',
  GYM_INACTIVE: 'Zal aktiv deyil',
  ALREADY_SCANNED_TODAY: 'Bu gün artıq giriş edib',
  CONFIRMATION_REQUIRED: 'Təsdiq gözlənilirdi',
  LIMIT_EXCEEDED: 'Giriş limiti dolub',
  NO_ACTIVE_SUBSCRIPTION: 'Aktiv abunəlik yoxdur',
  SUBSCRIPTION_FROZEN: 'Abunəlik dondurulub',
  TOO_FAR_FROM_GYM: 'Zaldan uzaqda idi',
  LOCATION_REQUIRED: 'Məkan icazəsi verilməyib',
  CHECKIN_REJECTED: 'Giriş rədd edildi',
  CHECKIN_FAILED: 'Texniki xəta',
}

const SORT_OPTIONS = [
  { value: 'date_desc', label: 'Ən yeni' },
  { value: 'date_asc', label: 'Ən köhnə' },
  { value: 'gymName_asc', label: 'Zal (A–Z)' },
  { value: 'status_asc', label: 'Nəticə' },
  { value: 'platform_asc', label: 'Platforma' },
] as const
type Sort = (typeof SORT_OPTIONS)[number]['value']

const ok = (r: QrHistoryItem) => r.status === 'Uğurlu'

function reason(r: QrHistoryItem): string | null {
  if (ok(r) || !r.failedReason) return null
  // Unknown future codes stay readable instead of showing SCREAMING_CASE.
  return REASONS[r.failedReason] ?? r.failedReason.toLowerCase().replace(/_/g, ' ')
}

function platform(p: string): string | null {
  if (!p || p === 'N/A' || p === 'DEV_SEED') return null
  return p === 'Web/Other' ? 'Digər' : p
}

function distance(m?: number | null): string | null {
  if (m == null || !Number.isFinite(m)) return null
  return m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1)} km`
}

const dash = <span className="text-[#94a3b8]">—</span>

const rowId = (r: QrHistoryItem) => `${r.dateTime}|${r.gymName}|${r.status}|${r.failedReason ?? ''}|${r.distanceMeters ?? ''}`

function exportCsv(rows: QrHistoryItem[]) {
  const data = [
    ['Tarix', 'Zal', 'Nəticə', 'Səbəb', 'Zala məsafə', 'Platforma'],
    ...rows.map((r) => [r.dateTime, r.gymName, ok(r) ? 'Daxil olub' : 'Rədd edilib', reason(r) ?? '', distance(r.distanceMeters) ?? '', platform(r.platform) ?? '']),
  ]
  downloadBlob(`qr-skanlar_${new Date().toISOString().slice(0, 10)}.csv`, '\uFEFF' + toCsv(data), 'text/csv;charset=utf-8;')
}

export function AccessTab({ userId }: { userId: string }) {
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState<Sort>('date_desc')
  const [page, setPage] = useState(1)
  const query = useDebouncedValue(search.trim())
  const { data, isLoading, isError, refetch } = useCustomerQrHistoryQuery(userId, { page, size: PAGE_SIZE, query, sort })
  const rows = data?.items ?? []
  const total = data?.total ?? 0
  // Kept across pages and searches: id -> row, exported as-is.
  const [picked, setPicked] = useState<Map<string, QrHistoryItem>>(new Map())
  const pickedOnPage = rows.filter((r) => picked.has(rowId(r))).length
  const toggle = (list: QrHistoryItem[], on: boolean) =>
    setPicked((prev) => {
      const next = new Map(prev)
      for (const r of list) {
        if (on) next.set(rowId(r), r)
        else next.delete(rowId(r))
      }
      return next
    })

  const columns: AdminDataTableColumn<QrHistoryItem>[] = useMemo(
    () => [
      { id: 'datetime', label: 'Tarix', defaultWidth: 160, minWidth: 140, maxWidth: 220, render: (r) => <DateTimeCell text={r.dateTime && r.dateTime !== 'N/A' ? r.dateTime : '—'} /> },
      { id: 'gym', label: 'Zal', defaultWidth: 220, minWidth: 150, maxWidth: 360, flex: true, render: (r) => <span className="block truncate font-medium text-[#14234b]" title={r.gymName}>{r.gymName}</span> },
      { id: 'result', label: 'Nəticə', defaultWidth: 130, minWidth: 110, maxWidth: 180, render: (r) => <StatusBadge tone={ok(r) ? 'success' : 'danger'}>{ok(r) ? 'Daxil olub' : 'Rədd edilib'}</StatusBadge> },
      {
        id: 'reason',
        label: 'Səbəb',
        defaultWidth: 240,
        minWidth: 150,
        maxWidth: 380,
        render: (r) => {
          const label = reason(r)
          return label ? <span className="block truncate" title={label}>{label}</span> : dash
        },
      },
      { id: 'distance', label: 'Zala məsafə', defaultWidth: 120, minWidth: 100, maxWidth: 160, render: (r) => { const d = distance(r.distanceMeters); return d ? <span className="tabular-nums">{d}</span> : dash } },
      { id: 'platform', label: 'Platforma', defaultWidth: 110, minWidth: 90, maxWidth: 160, render: (r) => platform(r.platform) ?? dash },
    ],
    [],
  )

  return (
    <div className={CARD}>
      <div className="flex flex-col gap-0.5">
        <h2 className="text-[15px] font-semibold text-[#14234b]">Giriş tarixçəsi</h2>
        {isLoading ? <CountBone /> : <p className="text-[12.5px] text-[#64748b]">{`${total} QR skan`}</p>}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <ListSearch value={search} onChange={(v) => { setSearch(v); setPage(1) }} placeholder="Zal adı ilə axtar" />
        <SortMenu title="Sırala" value={sort} options={SORT_OPTIONS} onChange={(v) => { setSort(v); setPage(1) }} />
      </div>

      {isError ? (
        <TableEmptyState
          icon={AlertCircle}
          title="Giriş tarixçəsi yüklənmədi"
          description="Bir az sonra yenidən yoxlayın."
          action={<button type="button" className="fn-control" onClick={() => refetch()}>Yenidən yoxla</button>}
          className="rounded-[12px] border border-[#ececed] bg-white"
        />
      ) : (
        <AdminDataTable
          storageKey="customer-access-v3"
          columns={columns}
          rows={rows}
          getRowId={rowId}
          selection={{
            headerChecked: rows.length > 0 && pickedOnPage === rows.length,
            headerIndeterminate: pickedOnPage > 0 && pickedOnPage < rows.length,
            onToggleAll: () => toggle(rows, pickedOnPage < rows.length),
            isRowSelected: (id) => picked.has(String(id)),
            onToggleRow: (id) => {
              const row = rows.find((r) => rowId(r) === String(id))
              if (row) toggle([row], !picked.has(rowId(row)))
            },
          }}
          selectedCount={picked.size}
          selectedLabel={`${picked.size} skan seçilib`}
          onClearSelection={() => setPicked(new Map())}
          selectionActions={
            <button type="button" className="fn-control" onClick={() => exportCsv([...picked.values()])}>
              <Image src="/export-icon.svg" width={15} height={15} alt="" />
              <span>Export</span>
            </button>
          }
          isLoading={isLoading}
          emptyTitle={query ? 'Axtarışa uyğun giriş tapılmadı.' : 'QR skan yoxdur'}
        />
      )}

      {!isError && total > 0 ? <TablePagination total={total} page={page} perPage={PAGE_SIZE} onChange={setPage} /> : null}
    </div>
  )
}
