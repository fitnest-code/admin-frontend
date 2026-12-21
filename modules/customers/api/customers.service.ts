import { apiGet, apiPost, apiPatch, apiDelete } from '@/lib/api/client'
import { planSortRank } from '@/modules/subscriptions/plan-tier'
import type {
  CustomerCurrentSubscription,
  CustomerDetailApiResponse,
  CustomerProfile,
  CustomersResponse,
  CustomersSummary,
  GetCustomersParams,
  QrHistoryItem,
  SubscriptionPackageName,
  UserPaymentHistoryItem,
  UserStatistics,
} from '@/modules/customers/types/customer.types'

export function getCustomers(params?: GetCustomersParams) {
  return apiGet<CustomersResponse>('/api/v1/admin/users', { params })
}

/** Customers page list (customers only; `roles` is ignored by the endpoint). */
export function getCustomerList(params?: Omit<GetCustomersParams, 'roles'>) {
  return apiGet<CustomersResponse>('/api/admin/v1/customers', { params })
}

/** Every customer matching the filters (for "select all"); the server caps a page at 100. */
export function getAllCustomers(params: Omit<GetCustomersParams, 'roles' | 'page' | 'size'>) {
  return allPages((page, size) => getCustomerList({ ...params, page, size }))
}

/** Every user matching the filters (e.g. all partners), for "select all". */
export function getAllUsers(params: Omit<GetCustomersParams, 'page' | 'size'>) {
  return allPages((page, size) => getCustomers({ ...params, page, size }))
}

/** All pages of a list, 100 rows a request, at most 4 at once. */
async function allPages(fetchPage: (page: number, size: number) => Promise<CustomersResponse>) {
  const size = 100
  const first = await fetchPage(0, size)
  const pages = Math.ceil(first.total / size)
  const rest = await mapLimit(Math.max(0, pages - 1), 4, (i) => fetchPage(i + 1, size))
  return [first, ...rest].flatMap((res) => res.items)
}

/** Runs fn(0..count-1) with at most `limit` in flight; results keep index order. */
async function mapLimit<T>(count: number, limit: number, fn: (i: number) => Promise<T>): Promise<T[]> {
  const out: T[] = new Array(count)
  let next = 0
  const worker = async () => {
    while (next < count) {
      const i = next++
      out[i] = await fn(i)
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, count) }, worker))
  return out
}

export function getCustomersSummary() {
  return apiGet<CustomersSummary>('/api/admin/v1/customers/summary')
}

function normalizePackageNames(res: unknown): SubscriptionPackageName[] {
  if (Array.isArray(res)) return res as SubscriptionPackageName[]
  if (res && typeof res === 'object') {
    const obj = res as Record<string, unknown>
    if (Array.isArray(obj.data)) return obj.data as SubscriptionPackageName[]
    if (Array.isArray(obj.items)) return obj.items as SubscriptionPackageName[]
  }
  return []
}

/** Bronze, Silver, Gold, Platinum, then any other package by name; tier comes from the name via planTier, in every language. */
function sortByPlanTier(names: SubscriptionPackageName[]) {
  return [...names].sort((a, b) => planSortRank(a.name) - planSortRank(b.name) || a.name.localeCompare(b.name))
}

export async function getSubscriptionPackageNames() {
  const res = await apiGet<unknown>(
    '/api/v1/admin/subscription-packages/names',
  )
  // Guard: empty gateway bodies / wrapped payloads must not reach .map in the UI.
  return sortByPlanTier(normalizePackageNames(res))
}

export function getUserStatistics(refresh = false) {
  return apiGet<UserStatistics>('/api/v1/admin/users/statistics', {
    params: refresh ? { refresh: true } : undefined,
  })
}

export interface QrHistoryParams {
  page: number
  size: number
  query?: string
  sort?: string
}

/** One page of a customer's QR scans; search (gym name) and sort run on the server. */
export function getUserQrHistory(userId: string, p: QrHistoryParams) {
  return apiGet<{ items: QrHistoryItem[]; total: number; page: number; pageSize: number }>(
    `/api/v1/admin/gyms/users/${userId}/qr-history`,
    { params: { page: p.page, size: p.size, query: p.query || undefined, sort: p.sort } },
  )
}

export function getUserPaymentHistory(userId: string, page: number, pageSize: number) {
  return apiGet<{ items: UserPaymentHistoryItem[]; total: number }>(`/api/v1/admin/payments/user/${userId}/history`, {
    params: { page, pageSize },
  })
}

export function getCustomerCurrentSubscription(userId: string) {
  return apiGet<CustomerCurrentSubscription>(`/api/v1/admin/subscriptions/users/${userId}/current`)
}

export interface UpdateEntryLimitBody {
  remainingLimit: number
  totalLimit?: number
}

export function updateCustomerEntryLimit(userId: string, body: UpdateEntryLimitBody) {
  return apiPatch<CustomerCurrentSubscription>(
    `/api/v1/admin/subscriptions/users/${userId}/current/entry-limit`,
    body,
  )
}

export function freezeCustomerSubscription(userId: string, days: number) {
  return apiPost<CustomerCurrentSubscription>(
    `/api/v1/admin/subscriptions/users/${userId}/freeze`,
    { days },
  )
}

export function unfreezeCustomerSubscription(userId: string) {
  return apiPost<CustomerCurrentSubscription>(
    `/api/v1/admin/subscriptions/users/${userId}/unfreeze`,
  )
}

export async function getCustomerById(id: string): Promise<CustomerProfile> {
  const data = await apiGet<CustomerDetailApiResponse>(`/api/v1/admin/users/${id}`)
  
  // Parse fullName into name and surname
  const nameParts = (data.fullName || '').split(' ')
  const name = nameParts[0] || null
  const surname = nameParts.slice(1).join(' ') || null
  
  return {
    id: data.userId,
    name,
    surname,
    fullName: data.fullName || null,
    phoneNumber: data.phoneNumber || null,
    email: data.email || null,
    userStatus: data.userStatus || data.status || 'ACTIVE',
    subscriptionStatus: null,
    registeredAt: data.registrationDate,
    birthDate: data.birthDate,
    platform: data.platform === 'N/A' || data.platform === 'UNKNOWN' ? null : data.platform,
    goal: data.goalTitle,
    height: data.height,
    weight: data.weight,
    bmi: data.bmiIndex,
    photoUrl: null,
    role: data.role || null,
    coinBalance: toNumber(data.coinBalance),
    coinAznEquivalent: toNumber(data.coinAznEquivalent),
    paymentMethod: data.paymentMethod ?? null,
  }
}

function toNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

export function blockUser(userId: number) {
  return apiPost<void>(`/api/v1/admin/users/${userId}/block`)
}

export function unblockUser(userId: number) {
  return apiPost<void>(`/api/v1/admin/users/${userId}/unblock`)
}

export function resetUserPassword(userId: number, newPassword: string) {
  return apiPost<void>(`/api/v1/admin/users/${userId}/password/reset`, { newPassword })
}

export interface UserRoleDto {
  id: string
  name: string
}

export function getAllRoles() {
  return apiGet<UserRoleDto[]>('/api/v1/admin/roles')
}

export function changeUserRole(userId: number, role: string) {
  return apiPost<void>(`/api/v1/admin/users/${userId}/change-role`, { role })
}

export function deleteUserSubscriptions(userId: string | number) {
  return apiDelete<void>(`/api/v1/admin/subscriptions/users/${userId}/all`)
}

export function resetDeviceLimit(userId: number) {
  return apiPost<void>(`/api/v1/admin/users/${userId}/device-limit/reset`)
}

export function hardDeleteUser(userId: number) {
  return apiDelete<void>(`/api/v1/admin/users/${userId}/hard-delete`)
}

export interface AdminRoleRawDto {
  id: number
  name: string
}

export function getRawRoles() {
  return apiGet<AdminRoleRawDto[]>('/api/v1/admin/roles/raw')
}

export function createRole(name: string) {
  return apiPost<AdminRoleRawDto>(`/api/v1/admin/roles?name=${encodeURIComponent(name)}`)
}

export function deleteRole(roleId: number) {
  return apiDelete<void>(`/api/v1/admin/roles/${roleId}`)
}

