export type { SpringPage } from '@/modules/bol-ode/types'

export type AbbStatus =
  | 'INIT'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'REJECTED'
  | 'EXPIRED'
  | 'CANCELLED'
  | 'CLOSED'
  | 'FAILED'
  | 'REVERSED'

export const ABB_STATUSES: AbbStatus[] = [
  'INIT',
  'IN_PROGRESS',
  'COMPLETED',
  'REJECTED',
  'EXPIRED',
  'CANCELLED',
  'CLOSED',
  'FAILED',
  'REVERSED',
]

export type AbbStatusSource = 'CALLBACK' | 'SCHEDULED_CHECK' | 'MANUAL_REFRESH'
export type AbbHistorySource = AbbStatusSource | 'SYSTEM' | 'ADMIN'
export type AbbHistoryAction = 'CREATED' | 'STATUS_CHANGED' | 'MANUAL_REFRESH' | 'FULL_REVERSE' | 'PARTIAL_REVERSE'

export interface AbbBnplListParams {
  page?: number
  size?: number
  q?: string
  status?: AbbStatus[]
  dateFrom?: string
  dateTo?: string
}

export interface AbbBnplListItem {
  reference: string
  abbOrderId: string | null
  createdAt: string
  customerId: number | null
  customerName: string | null
  phone: string | null
  packageName: string | null
  planDurationMonths: number | null
  amount: number
  currency: string
  term: number | null
  abbStatus: AbbStatus
  paymentStatus: string
  partialReverseCount: number
}

export interface AbbBnplCounts {
  total: number
  byStatus: Record<AbbStatus, number>
}

export interface AbbBnplHistoryEntry {
  id: number
  actionType: AbbHistoryAction
  source: AbbHistorySource
  actorUserId: number | null
  actorName: string | null
  fromAbbStatus: string | null
  toAbbStatus: string | null
  fromPaymentStatus: string | null
  toPaymentStatus: string | null
  amount: number | null
  message: string | null
  createdAt: string
}

export interface AbbBnplDetail {
  reference: string
  abbOrderId: string | null
  createdAt: string
  packageName: string | null
  planDurationMonths: number | null
  term: number | null
  amount: number
  currency: string
  coinsUsed: number | null
  paymentMethod: 'ABB_BNPL'
  bankSettledAt: string | null
  customerId: number | null
  customerName: string | null
  customerPhone: string | null
  partialReverseCount: number
  reversedAmount: number | null
  reversableAmount: number | null
  abbStatus: AbbStatus
  paymentStatus: string
  statusMessage: string | null
  lastStatusUpdatedAt: string | null
  lastStatusSource: AbbStatusSource | null
  refreshAvailableInSeconds: number
  history: AbbBnplHistoryEntry[]
}
