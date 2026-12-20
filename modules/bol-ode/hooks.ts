'use client'

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiGet } from '@/lib/api/client'
import { getCustomers } from '@/modules/customers/api/customers.service'
import { queryKeys } from '@/lib/query/query-keys'
import {
  assignBolOdeSubscription,
  getBolOde,
  getBolOdeCounts,
  getBolOdeHistory,
  getBolOdeList,
  reopenBolOde,
  updateBolOde,
} from './api'
import type { BolOdeDetail, BolOdeListParams, BolOdeUpdateBody } from './types'

export function useBolOdeListQuery(params?: BolOdeListParams) {
  return useQuery({
    queryKey: queryKeys.bolOde.list(params as Record<string, unknown> | undefined),
    placeholderData: keepPreviousData,
    queryFn: () => getBolOdeList(params),
    staleTime: 0,
    refetchOnMount: 'always',
  })
}

/** The list's status cards; refreshed with the list, as a status change moves a count. */
export function useBolOdeCountsQuery() {
  return useQuery({
    queryKey: queryKeys.bolOde.counts(),
    queryFn: getBolOdeCounts,
    staleTime: 0,
    refetchOnMount: 'always',
  })
}

export function useBolOdeQuery(id: string | number) {
  return useQuery({
    queryKey: queryKeys.bolOde.detail(id),
    queryFn: () => getBolOde(id),
    staleTime: 0,
  })
}

export function useBolOdeHistoryQuery(id: string | number) {
  return useQuery({
    queryKey: queryKeys.bolOde.history(id),
    queryFn: () => getBolOdeHistory(id),
    staleTime: 0,
  })
}

function useBolOdeMutation<V>(id: string | number, fn: (v: V) => Promise<BolOdeDetail>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: (detail) => {
      queryClient.setQueryData(queryKeys.bolOde.detail(id), detail)
      // List rows and the history timeline both change after any admin action.
      queryClient.invalidateQueries({ queryKey: queryKeys.bolOde.history(id) })
      queryClient.invalidateQueries({ queryKey: ['bol-ode', 'list'] })
      queryClient.invalidateQueries({ queryKey: queryKeys.bolOde.counts() })
    },
  })
}

export function useUpdateBolOdeMutation(id: string | number) {
  return useBolOdeMutation(id, (body: BolOdeUpdateBody) => updateBolOde(id, body))
}

export function useReopenBolOdeMutation(id: string | number) {
  return useBolOdeMutation(id, (reason: string) => reopenBolOde(id, reason))
}

export function useAssignBolOdeSubscriptionMutation(id: string | number) {
  return useBolOdeMutation(id, (override: { packageId: number; optionId: number }) =>
    assignBolOdeSubscription(id, override),
  )
}

/** Admin dropdown source + current admin id (from /me). */
export function useBolOdeAdminsQuery() {
  return useQuery({
    queryKey: ['bol-ode', 'admins'],
    queryFn: async () => {
      const [page, me] = await Promise.all([
        getCustomers({ page: 0, size: 100, roles: ['ROLE_ADMIN'] }),
        apiGet<any>('/me'),
      ])
      const p = me?.data || me
      return { admins: page.items ?? [], meId: (p?.user_id ?? p?.id ?? p?.userId ?? null) as number | null }
    },
    staleTime: 60_000,
  })
}
