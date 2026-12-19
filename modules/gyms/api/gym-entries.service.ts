import { apiGet } from '@/lib/api/client'
import type {
  GetGymEntriesParams,
  GymEntriesFilters,
  GymEntriesResponse,
  GymEntriesSummary,
  GymEntryRow,
} from '@/modules/gyms/types/gym.types'

const base = (gymId: string | number) => `/api/admin/v1/gyms/${gymId}/entries`
const filterParams = ({ search, status, sort, from, to }: GymEntriesFilters) => ({
  search: search || undefined,
  status,
  sort,
  from,
  to,
})

export function getGymEntriesSummary(gymId: string | number, { from, to }: Pick<GymEntriesFilters, 'from' | 'to'> = {}) {
  return apiGet<GymEntriesSummary>(`${base(gymId)}/summary`, { params: { from, to } })
}

export async function getGymEntries(gymId: string | number, { page = 1, pageSize = 10, ...filters }: GetGymEntriesParams = {}) {
  const res = await apiGet<GymEntriesResponse>(base(gymId), {
    params: { page: page - 1, size: pageSize, ...filterParams(filters) },
  })
  return { ...res, page }
}

/** Entries matching the filters, in one request (backend caps at 5000). */
export function getGymEntriesExport(gymId: string | number, filters: GymEntriesFilters = {}) {
  return apiGet<GymEntryRow[]>(`${base(gymId)}/export`, { params: filterParams(filters) })
}
