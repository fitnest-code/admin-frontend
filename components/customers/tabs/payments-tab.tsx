'use client'

import { useMemo, useState } from 'react'
import { Copy, Download, Eye, MoreHorizontal } from 'lucide-react'
import { toast } from 'sonner'
import { downloadBlob } from '@/lib/download'
import { TablePagination } from '@/components/ui/table-pagination'
import { StatusBadge, type StatusTone } from '@/components/ui/status-badge'
import { AdminDataTable, type AdminDataTableColumn } from '@/components/ui/admin-data-table'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { PaymentId } from '@/components/payments/payment-id'
import { PaymentMethod, paymentMethodName } from '@/components/payments/payment-method'
import { useCustomerPaymentsQuery } from '@/modules/customers/hooks/use-customers-query'
import type { UserPaymentHistoryItem } from '@/modules/customers/types/customer.types'

// shortcut: the history endpoint returns every payment, so paging is client-side; move to server paging if a customer gets hundreds.
const PAGE_SIZE = 10
const CARD = 'flex flex-col gap-4 rounded-[12px] border border-[#ececed] bg-white p-4 sm:p-5'
const MENU_ITEM = 'flex cursor-pointer items-center gap-2 px-2.5 py-2 text-[13px] text-[#14234b]'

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

function downloadReceipt(row: UserPaymentHistoryItem) {
  const content = [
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
  downloadBlob(`qebz-${row.transactionId || row.orderId || 'odenis'}.txt`, content, 'text/plain;charset=utf-8')
}

export function PaymentsTab({ userId }: { userId: string }) {
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<UserPaymentHistoryItem | null>(null)
  const { data = [], isLoading, isError, refetch } = useCustomerPaymentsQuery(userId)
  const rows = data.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  const columns: AdminDataTableColumn<UserPaymentHistoryItem>[] = useMemo(
    () => [
      { id: 'date', label: 'Tarix', defaultWidth: 160, minWidth: 140, maxWidth: 220, render: (r) => <span className="whitespace-nowrap tabular-nums">{shownDate(r.dateTime)}</span> },
      { id: 'amount', label: 'Məbləğ', defaultWidth: 110, minWidth: 90, maxWidth: 160, render: (r) => <span className="font-medium tabular-nums text-[#14234b]">{money(r.amount)}</span> },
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
      { id: 'transactionId', label: 'Tranzaksiya ID', defaultWidth: 150, minWidth: 120, maxWidth: 260, render: (r) => <PaymentId value={r.transactionId} fromBank={r.bankIdField === 'transactionId'} truncate /> },
      { id: 'orderId', label: 'Sifariş ID', defaultWidth: 120, minWidth: 110, maxWidth: 240, render: (r) => <PaymentId value={r.orderId} fromBank={r.bankIdField === 'orderId'} truncate /> },
      { id: 'rrn', label: 'RRN', defaultWidth: 130, minWidth: 100, maxWidth: 220, render: (r) => <PaymentId value={r.rrn} fromBank truncate /> },
      {
        id: 'actions',
        label: '',
        defaultWidth: 56,
        minWidth: 56,
        maxWidth: 56,
        reorderable: false,
        hideable: false,
        render: (r) => (
          <div className="flex justify-end" onClick={(e) => e.stopPropagation()}>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button type="button" aria-label="Əməliyyatlar" className="flex size-8 cursor-pointer items-center justify-center rounded-[6px] text-[#476c8c] hover:bg-[#eef3f6] hover:text-[#14234b]">
                  <MoreHorizontal size={16} />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-[220px] rounded-[8px] border border-[#e6ebf0] p-1">
                <DropdownMenuItem className={MENU_ITEM} onClick={() => setSelected(r)}><Eye size={14} />Ətraflı bax</DropdownMenuItem>
                {r.transactionId ? <DropdownMenuItem className={MENU_ITEM} onClick={() => copy(r.transactionId, 'Tranzaksiya ID')}><Copy size={14} />Tranzaksiya ID-ni kopyala</DropdownMenuItem> : null}
                {r.orderId ? <DropdownMenuItem className={MENU_ITEM} onClick={() => copy(r.orderId, 'Sifariş ID')}><Copy size={14} />Sifariş ID-ni kopyala</DropdownMenuItem> : null}
                <DropdownMenuItem className={MENU_ITEM} onClick={() => downloadReceipt(r)}><Download size={14} />Qəbzi yüklə</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        ),
      },
    ],
    [],
  )

  return (
    <div className={CARD}>
      <div className="flex flex-col gap-0.5">
        <h2 className="text-[15px] font-semibold text-[#14234b]">Ödəniş məlumatları</h2>
        <p className="text-[12.5px] text-[#64748b]">{isLoading ? ' ' : `${data.length} ödəniş`}</p>
      </div>

      {isError ? (
        <div className="flex flex-col items-center gap-3 rounded-[8px] border border-dashed border-[#d6dde4] bg-[#fafbfc] px-4 py-10 text-center text-[13px] text-[#64748b]">
          Ödəniş məlumatları yüklənmədi.
          <button type="button" className="fn-control" onClick={() => refetch()}>Yenidən yoxla</button>
        </div>
      ) : (
        <AdminDataTable
          fixed
          storageKey="customer-payments-v2"
          columns={columns}
          rows={rows}
          getRowId={(r) => r.transactionId || r.orderId || r.dateTime}
          isLoading={isLoading}
          emptyTitle="Bu müştərinin ödənişi yoxdur."
        />
      )}

      {data.length > PAGE_SIZE ? <TablePagination total={data.length} page={page} perPage={PAGE_SIZE} onChange={setPage} /> : null}

      {selected ? <PaymentDetail payment={selected} onClose={() => setSelected(null)} /> : null}
    </div>
  )
}

function PaymentDetail({ payment, onClose }: { payment: UserPaymentHistoryItem; onClose: () => void }) {
  const [label, tone] = statusOf(payment.status)
  const rows: [string, React.ReactNode][] = [
    ['Status', <StatusBadge key="s" tone={tone}>{label}</StatusBadge>],
    ['Məbləğ', <span key="a" className="font-semibold tabular-nums">{money(payment.amount)}</span>],
    ['Tarix', <span key="d" className="tabular-nums">{shownDate(payment.dateTime)}</span>],
    ['Ödəniş üsulu', <PaymentMethod key="m" method={payment.paymentMethod} />],
    ['Tranzaksiya ID', <PaymentId key="t" value={payment.transactionId} fromBank={payment.bankIdField === 'transactionId'} />],
    ['Sifariş ID', <PaymentId key="o" value={payment.orderId} fromBank={payment.bankIdField === 'orderId'} />],
    ['RRN', <PaymentId key="r" value={payment.rrn} fromBank />],
  ]
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent className="gap-0 overflow-hidden rounded-[12px] p-0 sm:max-w-[520px]">
        <DialogHeader className="border-b border-[#eef1f4] px-5 pt-5 pb-4 text-left">
          <DialogTitle className="text-[16px] font-semibold text-[#14234b]">Ödəniş</DialogTitle>
        </DialogHeader>
        <dl className="divide-y divide-[#f1f5f9] px-5 py-2">
          {rows.map(([k, v]) => (
            <div key={k} className="grid grid-cols-[130px_1fr] items-center gap-4 py-3">
              <dt className="text-[13px] text-[#64748b]">{k}</dt>
              <dd className="min-w-0 break-all text-sm text-[#0f172a]">{v}</dd>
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
