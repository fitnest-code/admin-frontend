'use client'

import { useMemo, useState } from 'react'
import { DateTimeCell } from '@/components/ui/date-time-cell'
import { AlertCircle, Check, Copy, Download } from 'lucide-react'
import { toast } from 'sonner'
import { downloadBlob } from '@/lib/download'
import { TablePagination } from '@/components/ui/table-pagination'
import { CountBone } from '../customer-skeletons'
import { StatusBadge, type StatusTone } from '@/components/ui/status-badge'
import { AdminDataTable, TableEmptyState, type AdminDataTableColumn } from '@/components/ui/admin-data-table'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { PaymentId } from '@/components/payments/payment-id'
import { PaymentMethod, paymentMethodName } from '@/components/payments/payment-method'
import { useCustomerPaymentsQuery } from '@/modules/customers/hooks/use-customers-query'
import type { UserPaymentHistoryItem } from '@/modules/customers/types/customer.types'

const PAGE_SIZE = 10
const CARD = 'flex flex-col gap-4 rounded-[12px] border border-[#ececed] bg-white p-4 sm:p-5'

// payment-backend sends these already in Azerbaijani; English kept for older rows.
const STATUS: Record<string, [string, StatusTone]> = {
  'uğurlu': ['Uğurlu', 'success'],
  success: ['Uğurlu', 'success'],
  completed: ['Uğurlu', 'success'],
  'uğursuz': ['Uğursuz', 'danger'],
  failed: ['Uğursuz', 'danger'],
  error: ['Uğursuz', 'danger'],
  'gözləmədə': ['Gözləmədə', 'warning'],
  pending: ['Gözləmədə', 'warning'],
  processing: ['Gözləmədə', 'warning'],
  'natamam ödəniş': ['Natamam ödəniş', 'neutral'],
  pending_user_action: ['Natamam ödəniş', 'neutral'],
  'geri qaytarıldı': ['Geri qaytarıldı', 'violet'],
  reversed: ['Geri qaytarıldı', 'violet'],
  'i̇adə edildi': ['İadə edildi', 'violet'],
  'iadə edildi': ['İadə edildi', 'violet'],
  refunded: ['İadə edildi', 'violet'],
}

function statusOf(raw: string): [string, StatusTone] {
  return STATUS[(raw || '').trim().toLowerCase()] ?? [raw || '—', 'neutral']
}

/** "337.5 AZN" -> "337.50 ₼". */
function money(raw: string): string {
  const n = Number.parseFloat(raw)
  if (!Number.isFinite(n)) return raw || '—'
  return /AZN|₼/i.test(raw) || !/[A-Z]{3}/.test(raw) ? `${n.toFixed(2)} ₼` : `${n.toFixed(2)} ${raw.replace(/[\d.,\s]/g, '')}`
}

const shownDate = (v: string) => (v && v !== 'N/A' ? v : '—')

function copy(value: string | undefined, label: string) {
  if (!value) return
  navigator.clipboard.writeText(value).then(
    () => toast.success(`${label} kopyalandı`),
    () => toast.error('Kopyalamaq alınmadı'),
  )
}

const rowId = (r: UserPaymentHistoryItem) => r.transactionId || r.orderId || r.dateTime

function receiptText(row: UserPaymentHistoryItem) {
  return [
    'FitNest qəbz',
    '=========================',
    `Tranzaksiya ID: ${row.transactionId || '—'}`,
    `Sifariş ID: ${row.orderId || '—'}`,
    `RRN: ${row.rrn || '—'}`,
    `Tarix: ${shownDate(row.dateTime)}`,
    `Məbləğ: ${money(row.amount)}`,
    `Ödəniş üsulu: ${paymentMethodName(row.paymentMethod) ?? '—'}`,
    `Status: ${statusOf(row.status)[0]}`,
    '=========================',
  ].join('\n')
}

function downloadReceipt(row: UserPaymentHistoryItem) {
  downloadBlob(`qebz-${row.transactionId || row.orderId || 'odenis'}.txt`, receiptText(row), 'text/plain;charset=utf-8')
}

/** One file with every selected receipt (browsers block many separate downloads). */
function downloadReceipts(rows: UserPaymentHistoryItem[]) {
  if (rows.length === 1) return downloadReceipt(rows[0])
  downloadBlob(`qebzler-${rows.length}.txt`, rows.map(receiptText).join('\n\n'), 'text/plain;charset=utf-8')
}

export function PaymentsTab({ userId }: { userId: string }) {
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<UserPaymentHistoryItem | null>(null)
  // Kept across pages: id -> row, so receipts can be built without refetching.
  const [picked, setPicked] = useState<Map<string, UserPaymentHistoryItem>>(new Map())
  const { data, isLoading, isError, refetch } = useCustomerPaymentsQuery(userId, page, PAGE_SIZE)
  const rows = data?.items ?? []
  const total = data?.total ?? 0
  const pickedOnPage = rows.filter((r) => picked.has(rowId(r))).length
  const toggle = (list: UserPaymentHistoryItem[], on: boolean) =>
    setPicked((prev) => {
      const next = new Map(prev)
      for (const r of list) {
        if (on) next.set(rowId(r), r)
        else next.delete(rowId(r))
      }
      return next
    })

  const columns: AdminDataTableColumn<UserPaymentHistoryItem>[] = useMemo(
    () => [
      { id: 'date', label: 'Tarix', defaultWidth: 160, minWidth: 140, maxWidth: 220, render: (r) => <DateTimeCell text={shownDate(r.dateTime)} /> },
      { id: 'amount', label: 'Məbləğ', defaultWidth: 110, minWidth: 90, maxWidth: 160, render: (r) => <span className="tabular-nums">{money(r.amount)}</span> },
      { id: 'method', label: 'Ödəniş üsulu', defaultWidth: 180, minWidth: 140, maxWidth: 280, render: (r) => <PaymentMethod method={r.paymentMethod} /> },
      {
        id: 'status',
        label: 'Status',
        defaultWidth: 160,
        minWidth: 110,
        maxWidth: 200,
        render: (r) => {
          const [label, tone] = statusOf(r.status)
          return <StatusBadge tone={tone}>{label}</StatusBadge>
        },
      },
      { id: 'transactionId', label: 'Tranzaksiya ID', defaultWidth: 140, minWidth: 120, maxWidth: 260, render: (r) => <PaymentId value={r.transactionId} fromBank={r.bankIdField === 'transactionId'} truncate /> },
      { id: 'orderId', label: 'Sifariş ID', defaultWidth: 110, minWidth: 110, maxWidth: 240, render: (r) => <PaymentId value={r.orderId} fromBank={r.bankIdField === 'orderId'} truncate /> },
      { id: 'rrn', label: 'RRN', defaultWidth: 150, minWidth: 100, maxWidth: 220, render: (r) => <PaymentId value={r.rrn} fromBank truncate /> },
    ],
    [],
  )

  return (
    <div className={CARD}>
      <div className="flex flex-col gap-0.5">
        <h2 className="text-[15px] font-semibold text-[#14234b]">Ödəniş məlumatları</h2>
        {isLoading ? <CountBone /> : <p className="text-[12.5px] text-[#64748b]">{`${total} ödəniş`}</p>}
      </div>

      {isError ? (
        <TableEmptyState
          icon={AlertCircle}
          title="Ödəniş məlumatları yüklənmədi"
          description="Bir az sonra yenidən yoxlayın."
          action={<button type="button" className="fn-control" onClick={() => refetch()}>Yenidən yoxla</button>}
          className="rounded-[12px] border border-[#ececed] bg-white"
        />
      ) : (
        <AdminDataTable
          storageKey="customer-payments-v4"
          onRowClick={setSelected}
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
          selectedLabel={`${picked.size} ödəniş seçilib`}
          onClearSelection={() => setPicked(new Map())}
          selectionActions={
            <button type="button" className="fn-control" onClick={() => downloadReceipts([...picked.values()])}>
              <Download size={14} />
              Qəbzləri yüklə
            </button>
          }
          isLoading={isLoading}
          emptyTitle="Ödəniş yoxdur"
        />
      )}

      {!isError && total > 0 ? <TablePagination total={total} page={page} perPage={PAGE_SIZE} onChange={setPage} /> : null}

      {selected ? <PaymentDetail payment={selected} onClose={() => setSelected(null)} /> : null}
    </div>
  )
}

function CopyButton({ value, label }: { value?: string; label: string }) {
  const [done, setDone] = useState(false)
  if (!value) return null
  return (
    <button
      type="button"
      aria-label={`${label} kopyala`}
      title="Kopyala"
      onClick={() => { copy(value, label); setDone(true); setTimeout(() => setDone(false), 1500) }}
      className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-[6px] text-[#64748b] hover:bg-[#eef3f6] hover:text-[#14234b]"
    >
      {done ? <Check size={14} className="text-[#0e7c8c]" /> : <Copy size={14} />}
    </button>
  )
}

function PaymentDetail({ payment, onClose }: { payment: UserPaymentHistoryItem; onClose: () => void }) {
  const [label, tone] = statusOf(payment.status)
  const ids: [string, string | undefined, boolean][] = [
    ['Tranzaksiya ID', payment.transactionId, payment.bankIdField === 'transactionId'],
    ['Sifariş ID', payment.orderId, payment.bankIdField === 'orderId'],
    ['RRN', payment.rrn, true],
  ]
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent className="gap-0 overflow-hidden rounded-[12px] p-0 sm:max-w-[520px]">
        <DialogHeader className="sr-only">
          <DialogTitle>Ödəniş</DialogTitle>
        </DialogHeader>

        {/* What happened: amount, state, when and how */}
        <div className="flex flex-col gap-3 border-b border-[#eef1f4] px-5 pt-5 pb-5">
          <span className="text-[12.5px] text-[#64748b]">Ödəniş · {shownDate(payment.dateTime)}</span>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-[26px] leading-8 font-semibold tabular-nums text-[#14234b]">{money(payment.amount)}</span>
            <StatusBadge tone={tone} className="h-7 rounded-[4px] text-[13px]">{label}</StatusBadge>
          </div>
          <PaymentMethod method={payment.paymentMethod} />
        </div>

        {/* Numbers to look the payment up with; bank ones are tagged */}
        <dl className="flex flex-col px-5 py-2">
          {ids.map(([k, v, fromBank]) => (
            <div key={k} className="grid grid-cols-[120px_1fr_auto] items-center gap-3 border-b border-[#f1f5f9] py-2.5 last:border-0">
              <dt className="text-[13px] text-[#64748b]">{k}</dt>
              <dd className="min-w-0 text-sm text-[#0f172a]"><PaymentId value={v} fromBank={fromBank} /></dd>
              <CopyButton value={v} label={k} />
            </div>
          ))}
        </dl>

        <div className="flex justify-end gap-2 border-t border-[#eef1f4] px-5 py-4">
          <button type="button" className="fn-control" onClick={() => downloadReceipt(payment)}><Download size={14} />Qəbzi yüklə</button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
