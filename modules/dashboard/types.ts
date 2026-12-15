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
  totalIncome: number
  incomeDeltaPct: number | null
  totalObligation: number
  obligationDeltaPct: number | null
  netBalance: number
  netDeltaPct: number | null
  marginPct: number
  refundAmount: number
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
  activeCustomers: number
  activeDeltaPct: number | null
  newRegistrations: number
  newDeltaPct: number | null
  newSparkline: number[]
  conversionPct: number
  conversionDeltaPp: number | null
}

export interface DashboardV2SubscriptionsBlock {
  startedInPeriod: number
  startedDeltaPct: number | null
  startedSparkline: number[]
  last7DaysCount: number
  activeCount: number
  activeDelta: number | null
  activeSparkline: number[]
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

export interface DashboardV2PackageCard {
  packageId: number
  packageName: string
  activeCount: number
  activeDelta: number | null
  frozenCount: number
  last7DaysCount: number
  endingIn30DaysCount: number
  sharePct: number
  durations: Array<{ months: number; count: number }>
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
  packageCards: DashboardV2PackageCard[]
  qr: DashboardV2QrBlock | null
  topGyms: DashboardV2TopGym[]
  blockErrors: string[]
  dateFrom: string
  dateTo: string
}

export interface DashboardV2CustomerItem {
  id: number
  fullName: string
  phoneNumber: string
  email: string
  userStatus: string
  subscriptionStatus: string
  role: string
  gymName: string | null
  platform: string | null
  registrationDate: string | null
  purchaseDate: string | null
}

export interface DashboardV2CustomerPage {
  content: DashboardV2CustomerItem[]
  totalElements: number
  page: number
  size: number
}
