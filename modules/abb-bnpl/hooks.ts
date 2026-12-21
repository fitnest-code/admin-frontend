'use client'

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { queryKeys } from '@/lib/query/query-keys'
import { getAbbBnpl, getAbbBnplCounts, getAbbBnplList, refreshAbbBnpl } from './api'
import type { AbbBnplListParams } from './types'

export function useAbbBnplListQuery(params?: AbbBnplListParams) {
  return useQuery({
    queryKey: queryKeys.abbBnpl.list(params as Record<string, unknown> | undefined),
    placeholderData: keepPreviousData,
    queryFn: () => getAbbBnplList(params),
    staleTime: 0,
    refetchOnMount: 'always',
  })
}

export function useAbbBnplCountsQuery() {
  return useQuery({
    queryKey: queryKeys.abbBnpl.counts(),
    queryFn: getAbbBnplCounts,
    staleTime: 0,
    refetchOnMount: 'always',
  })
}

export function useAbbBnplQuery(reference: string) {
  return useQuery({
    queryKey: queryKeys.abbBnpl.detail(reference),
    queryFn: () => getAbbBnpl(reference),
    staleTime: 0,
  })
}

export function useRefreshAbbBnplMutation(reference: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => refreshAbbBnpl(reference),
    onSuccess: (detail) => {
      queryClient.setQueryData(queryKeys.abbBnpl.detail(reference), detail)
      queryClient.invalidateQueries({ queryKey: ['abb-bnpl', 'list'] })
      queryClient.invalidateQueries({ queryKey: queryKeys.abbBnpl.counts() })
    },
  })
}
