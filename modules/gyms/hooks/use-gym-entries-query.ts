'use client'

import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { getGymEntries, getGymEntriesSummary } from '@/modules/gyms/api/gym-entries.service'
import type { GetGymEntriesParams, GymEntriesFilters } from '@/modules/gyms/types/gym.types'

// Prefixes shared with the analytics mutations in lib/query/gym-query.ts, which invalidate them.
export const gymEntriesKey = (gymId: string | number) => ['gyms', String(gymId), 'entries'] as const
export const gymEntriesSummaryKey = (gymId: string | number) => ['gyms', String(gymId), 'entries-summary'] as const

export function useGymEntriesSummaryQuery(gymId: string | number | undefined, range: Pick<GymEntriesFilters, 'from' | 'to'>) {
  return useQuery({
    queryKey: [...gymEntriesSummaryKey(gymId ?? ''), range],
    queryFn: () => getGymEntriesSummary(gymId!, range),
    enabled: Boolean(gymId),
    placeholderData: keepPreviousData,
  })
}

export function useGymEntriesQuery(gymId: string | number | undefined, params: GetGymEntriesParams) {
  return useQuery({
    queryKey: [...gymEntriesKey(gymId ?? ''), params],
    queryFn: () => getGymEntries(gymId!, params),
    enabled: Boolean(gymId),
    // Keep the old rows on screen while the next page/sort loads.
    placeholderData: keepPreviousData,
  })
}
