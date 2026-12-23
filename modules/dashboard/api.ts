import { apiGet } from '@/lib/api/client'
import type {
  CampaignReportResponse,
  CustomerGrowthResponse,
  DashboardList,
  DashboardV2SummaryResponse,
  IncomeReportResponse,
  KpiSummaryResponse,
  NewRegistrations,
  QrScansReportResponse,
} from './types'
import {
  getDateRangeForPeriod,
  toApiPeriod,
  type DashboardPeriod,
  type LocalDateRangeParams,
} from './period'

export function fetchKpiSummary() {
  return apiGet<KpiSummaryResponse>('/admin/dashboard/kpi-summary')
}

export function fetchQrScans(period: DashboardPeriod) {
  const { startDate, endDate } = getDateRangeForPeriod(period)
  return apiGet<QrScansReportResponse>('/admin/reports/qr-scans', {
    params: { startDate, endDate },
  })
}

export function fetchIncomeReport(period: DashboardPeriod) {
  const { startDate, endDate } = getDateRangeForPeriod(period)
  return apiGet<IncomeReportResponse>('/admin/reports/income', {
    params: { startDate, endDate },
  })
}

export function fetchCustomerGrowth(period: DashboardPeriod) {
  return apiGet<CustomerGrowthResponse>('/admin/dashboard/customer-growth', {
    params: { period: toApiPeriod(period) },
  })
}

/** Parallel Dashboard V2 BFF summary (income / obligations / subscriptions / top gyms). */
export function fetchDashboardV2Summary({ dateFrom, dateTo }: LocalDateRangeParams) {
  return apiGet<DashboardV2SummaryResponse>('/admin/dashboard/summary', {
    params: { dateFrom, dateTo },
  })
}

export function fetchNewRegistrations({ dateFrom, dateTo }: LocalDateRangeParams) {
  return apiGet<NewRegistrations>('/admin/dashboard/new-registrations', {
    params: { datePreset: 'CUSTOM', dateFrom, dateTo },
  })
}

/** Pricing campaign report by campaign code: successful purchases, discount and paid totals. */
export function fetchCampaignReport(campaignCode: string, { dateFrom, dateTo }: LocalDateRangeParams) {
  return apiGet<CampaignReportResponse>('/api/v2/admin/pricing-campaigns/by-code/report', {
    params: { campaignCode, dateFrom, dateTo },
  })
}

export type DashboardListName = 'payments' | 'refunds' | 'subscriptions'

export function fetchDashboardList<Row, Summary>(list: DashboardListName, params: object) {
  return apiGet<DashboardList<Row, Summary>>(`/admin/dashboard/${list}`, { params })
}

export function fetchDashboardCsv(list: 'payments' | 'refunds', params: object) {
  return apiGet<string>(`/admin/dashboard/${list}/export`, { params, headers: { Accept: 'text/csv' } })
}
