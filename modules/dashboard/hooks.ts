'use client'

import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { queryKeys } from '@/lib/query/query-keys'
import {
  fetchCustomerGrowth,
  fetchDashboardList,
  fetchDashboardV2Summary,
  fetchIncomeReport,
  fetchKpiSummary,
  fetchNewRegistrations,
  fetchQrScans,
  type DashboardListName,
} from './api'
import type { DashboardPeriod, LocalDateRangeParams } from './period'

export function useDashboardKpiSummaryQuery() {
  return useQuery({
    queryKey: queryKeys.dashboard.kpiSummary(),
    queryFn: fetchKpiSummary,
    staleTime: 60_000,
  })
}

export function useDashboardQrScansQuery(period: DashboardPeriod) {
  return useQuery({
    queryKey: queryKeys.dashboard.qrScans(period),
    queryFn: () => fetchQrScans(period),
    staleTime: 60_000,
  })
}

export function useDashboardIncomeQuery(period: DashboardPeriod) {
  return useQuery({
    queryKey: queryKeys.dashboard.income(period),
    queryFn: () => fetchIncomeReport(period),
    staleTime: 60_000,
  })
}

export function useDashboardCustomerGrowthQuery(period: DashboardPeriod) {
  return useQuery({
    queryKey: queryKeys.dashboard.customerGrowth(period),
    queryFn: () => fetchCustomerGrowth(period),
    staleTime: 60_000,
  })
}

export function useDashboardV2SummaryQuery(range: LocalDateRangeParams) {
  return useQuery({
    queryKey: queryKeys.dashboard.v2Summary(range.dateFrom, range.dateTo),
    queryFn: () => fetchDashboardV2Summary(range),
    staleTime: 60_000,
    placeholderData: keepPreviousData,
  })
}

export function useNewRegistrationsQuery(range: LocalDateRangeParams) {
  return useQuery({
    queryKey: queryKeys.dashboard.newRegistrations(range.dateFrom, range.dateTo),
    queryFn: () => fetchNewRegistrations(range),
    staleTime: 60_000,
    placeholderData: keepPreviousData,
  })
}

export function useDashboardListQuery<Row, Summary>(list: DashboardListName, params: object) {
  return useQuery({
    queryKey: queryKeys.dashboard.list(list, params),
    queryFn: () => fetchDashboardList<Row, Summary>(list, params),
    placeholderData: keepPreviousData,
  })
}
