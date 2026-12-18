import { apiGet, apiPatch, apiRequest } from '@/lib/api/client'
import { DEFAULT_WORKING_HOURS, type Gym, type Review, type Trainer } from '@/lib/gyms-data'
import type {
  AdminGymExportItem,
  AdminGymsResponse,
  GetAdminGymsParams,
  GetGymsParams,
  GymDetailResponse,
  GymInfoAdminResponse,
  GymListItem,
  GymLocationResponse,
  GymQrResponse,
  GymReservationRulesResponse,
  GymReviewsResponse,
  GymTrainersResponse,
  GymsResponse,
} from '@/modules/gyms/types/gym.types'

/** Admin gyms table (catalog /admin/v1/gyms: search by name, address or owner; drafts not listed). */
export async function getAdminGyms({ query, status, sort, page = 1, pageSize = 20 }: GetAdminGymsParams = {}) {
  const res = await apiGet<AdminGymsResponse>('/api/admin/v1/gyms', {
    params: { page: page - 1, size: pageSize, search: query || undefined, status, sort },
  })
  return { ...res, page }
}

/** Every gym matching the filters (for "select all" and export); the server caps a page at 100. */
export async function getAllAdminGyms(params: Omit<GetAdminGymsParams, 'page' | 'pageSize'>) {
  const pageSize = 100
  const first = await getAdminGyms({ ...params, page: 1, pageSize })
  const pages = Math.ceil(first.total / pageSize)
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, pages - 1) }, (_, i) => getAdminGyms({ ...params, page: i + 2, pageSize })),
  )
  return [first, ...rest].flatMap((res) => res.items)
}

/** Every gym matching the filters with contact and category data, in one request (for export). */
export function getAdminGymsExport({ query, status, sort }: Omit<GetAdminGymsParams, 'page' | 'pageSize'> = {}) {
  return apiGet<AdminGymExportItem[]>('/api/admin/v1/gyms/export', {
    params: { search: query || undefined, status, sort },
  })
}

export async function getGyms(params?: GetGymsParams) {
  const response = await apiGet<GymsResponse>('/api/v1/gyms', {
    params: {
      type: 'ALL',
      page: 1,
      page_size: 50,
      sort_dir: 'DESC',
      ...params,
    },
  })

  const items: GymListItem[] = response.items.map((item) => ({
    id: String(item.gymId),
    name: item.name,
    city: item.city,
    address: item.location,
    status: 'active',
    stars: item.stars,
    isNew: item.isNew,
    isSaved: item.isSaved,
    distanceKm: item.distanceKm ?? null,
  }))

  return {
    ...response,
    items,
  }
}

export async function getGymById(id: string): Promise<Gym> {
  const response = await apiGet<GymInfoAdminResponse>(`/api/v1/admin/gyms/${id}/details`)

  return {
    id: String(response.id),
    name: response.name,
    about: response.description ?? '',
    city: response.city ?? '',
    address: response.address ?? '',
    phone: response.phone ?? '',
    email: response.email ?? '',
    status: response.status === 'INACTIVE' || response.status === 'DELETED' ? 'inactive' : 'active',
    createdAt: response.createdAt ?? new Date().toLocaleDateString('az-AZ'),
    coverImage: response.coverImageUrl,
    images: [],
    genderType: 'mixed',
    workingHours: DEFAULT_WORKING_HOURS,
    subscriptionTiers: [],
    services: [],
    trainers: [],
    admins: [],
    supportedSubscriptions: [],
    categoryId: response.categoryId,
    categoryName: response.categoryName,
  }
}

export async function getGymTrainers(gymId: string, params?: { page?: number; page_size?: number; sort_dir?: 'ASC' | 'DESC' }) {
  const response = await apiGet<GymTrainersResponse>(`/api/v1/gyms/${gymId}/trainers`, {
    params: {
      page: 1,
      page_size: 10,
      sort_dir: 'DESC',
      ...params,
    },
  })

  const items: Trainer[] = response.items.map((trainer) => ({
    id: trainer.trainer_id,
    firstName: trainer.name,
    lastName: trainer.surname,
    phone: trainer.phone ?? '',
    email: trainer.email ?? '',
    role: trainer.profession?.name ?? 'Trainer',
    gymId,
    photo: trainer.picture,
  }))

  return {
    ...response,
    items,
  }
}

export async function getGymReviews(gymId: string, params?: { page?: number; page_size?: number; sort?: string }) {
  const response = await apiGet<GymReviewsResponse>(`/api/v1/gyms/${gymId}/reviews`, {
    params: {
      page: 1,
      page_size: 10,
      ...params,
    },
  })

  const items: Review[] = response.items.map((review) => ({
    id: review.review_id,
    gymId,
    gymName: '',
    userName: review.author?.full_name ?? 'Unknown user',
    rating: review.rating,
    comment: review.comment ?? '',
    status: 'approved',
    date: review.created_at ?? '',
  }))

  return {
    ...response,
    items,
  }
}

export async function getGymQr(gymId: string) {
  return apiGet<GymQrResponse>(`/api/v1/gyms/${gymId}/qr`)
}

export async function getGymLocation(gymId: string) {
  return apiGet<GymLocationResponse>(`/api/v1/gyms/${gymId}/location`)
}

export async function getGymReservationRules(gymId: string) {
  return apiGet<GymReservationRulesResponse>(`/api/v1/gyms/${gymId}/reservation-rules`)
}

export function toggleGymStatus(id: string, enabled: boolean) {
  return apiRequest<void>(`/admin/gyms/${id}/status`, {
    method: 'PATCH',
    params: { enabled }
  })
}
