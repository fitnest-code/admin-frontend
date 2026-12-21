export type BolOdeStatus = 'NEW' | 'PENDING' | 'IN_REVIEW' | 'APPROVED' | 'DECLINED' | 'CANCELLED'

export const BOL_ODE_STATUSES: BolOdeStatus[] = [
  'NEW',
  'PENDING',
  'IN_REVIEW',
  'APPROVED',
  'DECLINED',
  'CANCELLED',
]

// Statuses where the customer-facing wait countdown is still meaningful.
export const BOL_ODE_WAITING_STATUSES: BolOdeStatus[] = ['NEW', 'PENDING', 'IN_REVIEW']

/** Spring Data `Page` envelope as serialized by payment-backend. */
export interface SpringPage<T> {
  content: T[]
  totalElements: number
  totalPages: number
  number: number
  size: number
}

export interface BolOdeListItem {
  id: number
  displayId: string
  userId: number | null
  maskedFin: string | null
  contactPhone: string | null
  packageName: string | null
  durationMonths: number | null
  finalAmount: number | null
  status: BolOdeStatus
  assignedAdminUserId: number | null
  waitRemainingSeconds: number | null
  createdAt: string
  updatedAt: string | null
  /** First and last name; null when user-backend did not answer. */
  customerName?: string | null
}

export interface BolOdeDetail {
  id: number
  displayId: string
  paymentId: number | null
  paymentReference: string | null
  userId: number | null
  finCode: string | null
  birthDate: string | null
  contactPhone: string | null
  extraPhone1: string | null
  extraPhone2: string | null
  birbankConsentAccepted: boolean
  mygovConsentAccepted: boolean
  packageId: number | null
  optionId: number | null
  packageName: string | null
  durationMonths: number | null
  finalAmount: number | null
  status: BolOdeStatus
  declineReason: string | null
  declineReasonVisibleToCustomer: boolean
  assignedAdminUserId: number | null
  internalNote: string | null
  waitRemainingSeconds: number | null
  createdAt: string
  updatedAt: string | null
}

export interface BolOdeHistoryEntry {
  id: number
  actorType: string | null
  actorUserId: number | null
  fromStatus: BolOdeStatus | null
  toStatus: BolOdeStatus | null
  message: string | null
  declineReason: string | null
  actionType: string | null
  reason: string | null
  createdAt: string
}

/** Applications per status; every status is present. */
export interface BolOdeCounts {
  total: number
  byStatus: Record<BolOdeStatus, number>
}

export interface BolOdeListParams {
  status?: BolOdeStatus
  q?: string
  assignedAdminUserId?: number
  page?: number
  size?: number
}

export interface BolOdeUpdateBody {
  status?: BolOdeStatus
  declineReason?: string
  declineReasonVisibleToCustomer?: boolean
  internalNote?: string
}
