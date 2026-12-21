import { apiGet, apiPost } from '@/lib/api/client'
import type { AbbBnplCounts, AbbBnplDetail, AbbBnplListItem, AbbBnplListParams, SpringPage } from './types'

// Full /api/... path so the client skips its /api/v1 prefixing; proxied by the existing BFF.
const BASE = '/api/v1/admin/abb-bnpl'

// `status` is an array; the client repeats the param per value.
export const getAbbBnplList = (params?: AbbBnplListParams) =>
  apiGet<SpringPage<AbbBnplListItem>>(BASE, { params })

export const getAbbBnplCounts = () => apiGet<AbbBnplCounts>(`${BASE}/counts`)

export const getAbbBnpl = (reference: string) =>
  apiGet<AbbBnplDetail>(`${BASE}/${encodeURIComponent(reference)}`)

export const refreshAbbBnpl = (reference: string) =>
  apiPost<AbbBnplDetail>(`${BASE}/${encodeURIComponent(reference)}/refresh`)
