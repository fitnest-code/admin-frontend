export interface MetricCardDto {
  totalValue: number
  percentageChange: number
  isPositiveTrend: boolean
  periodLabel: string
}

export interface KpiSummaryResponse {
  activeCustomers: MetricCardDto
  partners: MetricCardDto
  activeSubscriptions: MetricCardDto
}

export interface QrScansReportResponse {
  count: number
  percentageChange?: number
  isPositiveTrend?: boolean
}

export type IncomeTierKey = 'bronze' | 'silver' | 'gold' | 'platinum'

export interface IncomeTrendPoint {
  periodLabel: string
  tierValues: Record<IncomeTierKey, number>
}

export interface IncomeReportResponse {
  totalIncome: number
  percentageChange: number
  isPositiveTrend: boolean
  trend: IncomeTrendPoint[]
}

export interface CustomerGrowthPoint {
  periodLabel: string
  newCustomers: number
  activeCustomers: number
}

export interface CustomerGrowthResponse {
  chartData: CustomerGrowthPoint[]
  overallGrowthPercentage: number
}

/**
 * Dashboard V2 summary. A change is null when there is nothing to compare with. Graphs have one value
 * per day and end on `dateTo`; some start later than `dateFrom`, at their first recorded day.
 */
export interface DashboardV2FinanceBlock {
  /** Net of confirmed refunds */
  totalIncome: number
  incomeDeltaPct: number | null
  refunds: {
    amount: number
    count: number
    deltaCount: number
    refundRatePct: number | null
    pending: { count: number; amount: number }
    sparkline: number[]
  } | null
  totalObligation: number
  obligationDeltaPct: number | null
  obligationFromRefundedCustomers: number
  /** paidAmount − refundAmount = revenue; revenue − gymObligation = value. Null when either side failed. */
  netRemainder: {
    paidAmount: number
    refundAmount: number
    revenue: number
    gymObligation: number
    value: number
  } | null
  netDeltaPct: number | null
  pendingBnplAmount: number
  obligationGyms: Array<{
    gymId: number
    gymName: string
    qrCount: number
    primaryGymSelectors: number
    amount: number
  }>
  incomeSparkline: number[]
  obligationSparkline: number[]
  netSparkline: number[]
}

export interface DashboardV2CustomersBlock {
  totalCustomers: number
  totalDeltaPct: number | null
  totalSparkline: number[]
  activeSubscriptions: number
  activeDelta: number | null
  activeSparkline: number[]
  /** Null when nobody registered in the period */
  conversionPct: number | null
  conversionDeltaPp: number | null
}

export interface DashboardV2SubscriptionsBlock {
  startedInPeriod: number
  startedDeltaPct: number | null
  startedSparkline: number[]
  last7DaysCount: number
  frozenCount: number
  frozenDelta: number
  frozenSparkline: number[]
  endedInPeriod: number
  endedDelta: number
  endedSparkline: number[]
  renewedInPeriod: number
  renewedDelta: number
  renewedSparkline: number[]
}

/** The share is in percent of the active subscriptions in the same block. */
export interface DashboardV2Duration {
  months: number
  count: number
  share: number
}

export interface DashboardV2PackagesTotal {
  activeCount: number
  delta: number | null
  byDuration: DashboardV2Duration[]
  newLast7Days: number
  endingIn30Days: number
  revenue: number | null
}

export interface DashboardV2PackageCard {
  packageId: number
  packageName: string
  activeCount: number
  activeDelta: number | null
  frozenCount: number
  last7DaysCount: number
  endingIn30DaysCount: number
  sharePct: number
  byDuration: DashboardV2Duration[]
  revenue: number | null
}

/** App download QR: all-time total, and what is recorded for the period. */
export interface DashboardV2AppQr {
  total: number
  inPeriod: number
  deltaPct: number | null
  sparkline: number[]
}

export interface DashboardV2QrBlock {
  totalScans: number
  totalDeltaPct: number | null
  sparkline: number[]
  light: DashboardV2AppQr
  dark: DashboardV2AppQr
}

export interface DashboardV2TopGym {
  gymId: number
  gymName: string
  category: string | null
  packages: string | null
  qrCount: number
  uniqueCustomers: number
  primaryGymSelectors: number
  amount: number
  trendPct: number | null
}

export interface DashboardV2SummaryResponse {
  finance: DashboardV2FinanceBlock | null
  customers: DashboardV2CustomersBlock | null
  subscriptions: DashboardV2SubscriptionsBlock | null
  packagesTotal: DashboardV2PackagesTotal | null
  packageCards: DashboardV2PackageCard[]
  qr: DashboardV2QrBlock | null
  topGyms: DashboardV2TopGym[]
  blockErrors: string[]
  dateFrom: string
  dateTo: string
}

/** Page of a list behind a dashboard card. Dates are Baku local time, without a zone. */
export interface DashboardList<Row, Summary> {
  content: Row[]
  page: number
  size: number
  totalElements: number
  totalPages: number
  summary: Summary
}

export interface NewRegistrations {
  count: number
  from: string
  to: string
}

export interface DashboardPayment {
  paymentId: number
  paidAt: string
  userId: number
  fullName: string
  phone: string
  packageName: string | null
  durationMonths: number | null
  /** EPOINT, ABB, KAPITAL, BOB, ABB_BNPL, KAPITAL_BOL_ODE, BIRBANK_BOL_ODE or COIN */
  paymentProvider: string | null
  paymentMethod: string | null
  amount: number
  discountNote: string | null
  transferPending: boolean
  /** Missing from an older user-backend. */
  coinsUsed?: number
  campaignName?: string | null
  /** For example GOOGLE_PAY or KAPITAL_INSTALLMENT */
  paymentType?: string | null
}

export interface DashboardPaymentSummary {
  count: number
  paidAmount: number
  refundAmount: number
  netRevenue: number
  pendingBnplAmount: number
  /** One value per day of the period, ending on dateTo; missing from an older user-backend. */
  countSparkline?: number[]
  paidSparkline?: number[]
  refundSparkline?: number[]
  netSparkline?: number[]
  pendingSparkline?: number[]
  dateTo?: string
}

export type RefundType = 'FULL' | 'PARTIAL' | 'REVERSAL'
export type RefundBankStatus = 'SUCCESS' | 'PENDING' | 'FAILED' | 'BANK_NEGOTIATION'
export type SubscriptionEffect = 'CANCELLED' | 'CONTINUES' | 'PENDING_CANCEL'

export interface DashboardRefund {
  refundId: number
  initiatedAt: string
  bankConfirmedAt: string | null
  originalPaymentId: number
  originalPaidAt: string
  userId: number
  fullName: string
  phone: string
  packageName: string | null
  durationMonths: number | null
  paymentMethod: string | null
  originalAmount: number
  refundedAmount: number
  type: RefundType
  initiatedBy: string | null
  bankStatus: RefundBankStatus
  subscriptionEffect: SubscriptionEffect | null
  fitcoinReversed: boolean
  usageBeforeRefund: { daysSinceStart: number | null; visitCount: number }
  gymObligationRemaining: number
}

export interface DashboardRefundSummary {
  count: number
  amount: number
  refundRatePct: number | null
  avgDaysPurchaseToRefund: number | null
  pending: { count: number; amount: number }
  byPaymentMethod: Array<{ paymentMethod: string; count: number; amount: number }>
  bankStatusCounts: Partial<Record<RefundBankStatus, number>>
}

export interface DashboardSubscription {
  subscriptionId: number
  userId: number
  fullName: string
  phone: string
  platform: string | null
  registeredAt: string | null
  packageName: string | null
  durationMonths: number | null
  paymentMethod: string | null
  purchasedAt: string
  endAt: string | null
  status: string
  entryCount: number
}

export interface DashboardSubscriptionSummary {
  /** The first tab is every plan together, without an id */
  tabs: Array<{ packageId?: number | null; packageName?: string | null; activeCount: number; newLast7Days: number }>
}

export interface CampaignReportResponse {
  campaignCode: string
  purchaseCount: number
  totalDiscountAmount: number
  totalPaidAmount: number
  dateFrom?: string | null
  dateTo?: string | null
}
