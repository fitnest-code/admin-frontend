'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { apiRequest } from '@/lib/api/client'

export interface PaymentsAnalyticsResponse {
  accumulatedAmount: number
  totalPaymentsAmount: number
  totalPaymentsCount: number
  paymentsTrendPct: number
  isPaymentsPositive: boolean
  totalTransfersAmount: number
  totalTransfersCount: number
  transfersTrendPct: number
  isTransfersPositive: boolean
  operationLogsCount: number
  operationLogsTrendPct: number
  isOperationLogsPositive: boolean
  paymentTrendPoints?: number[]
  operationLogsTrendPoints?: number[]
}

export interface TransferRequestPayload {
  amount: number
}

export interface TransferRequestResponse {
  requestId: string
  amount: number
  commission: number
  netAmount: number
  status: string
  createdAt: string
}

export interface PaymentRecordResponse {
  paymentId: number
  amount: number
  currency: string
  occurredAt?: string
  cardBrand?: string
  maskedPan?: string
  type?: string
  status?: string
  failureCode?: string
  transactionId?: string
  orderId?: string
  rrn?: string
  bankIdField?: 'transactionId' | 'orderId' | null
  owner?: string
  description?: string
}

export function usePaymentsAnalytics() {
  return useQuery<PaymentsAnalyticsResponse>({
    queryKey: ['admin', 'payments', 'analytics'],
    queryFn: async () => {
      return apiRequest<PaymentsAnalyticsResponse>('/api/v1/admin/reports/analytics')
    },
    staleTime: 60 * 1000,
  })
}

export function useAdminPaymentsHistory() {
  return useQuery<PaymentRecordResponse[]>({
    queryKey: ['admin', 'payments', 'history'],
    queryFn: async () => {
      return apiRequest<PaymentRecordResponse[]>('/api/v1/admin/payments')
    },
    staleTime: 30 * 1000,
  })
}

export interface AdminPaymentPage {
  items: PaymentRecordResponse[]
  total: number
  page: number
  pageSize: number
  /** Sum of amount over all rows matching the filters (AZN), not just this page. */
  totalAmount: number
}

export interface AdminPaymentFilters {
  page: number
  size: number
  search?: string
  status?: string
  cardBrand?: string
  from?: string
  to?: string
}

/** One page of payments, filtered, searched and summed by payment-backend. */
export function useAdminPaymentsPage(filters: AdminPaymentFilters) {
  return useQuery<AdminPaymentPage>({
    queryKey: ['admin', 'payments', 'history', 'page', filters],
    queryFn: () => apiRequest<AdminPaymentPage>('/api/v1/admin/payments', { params: { ...filters } }),
    placeholderData: (previous) => previous,
    staleTime: 30 * 1000,
  })
}

export function useRequestTransfer() {
  const queryClient = useQueryClient()
  return useMutation<TransferRequestResponse, Error, TransferRequestPayload>({
    mutationFn: async (payload) => {
      return apiRequest<TransferRequestResponse>('/api/v1/admin/transfers/request', {
        method: 'POST',
        body: payload,
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'payments', 'analytics'] })
      queryClient.invalidateQueries({ queryKey: ['admin', 'payments', 'history'] })
    },
  })
}
