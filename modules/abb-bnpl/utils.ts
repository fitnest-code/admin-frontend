import type { AbbStatus } from './types'

export type AbbTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral'

export const ABB_STATUS_TONE: Record<AbbStatus, AbbTone> = {
  INIT: 'info',
  IN_PROGRESS: 'warning',
  COMPLETED: 'success',
  REJECTED: 'danger',
  EXPIRED: 'neutral',
  CANCELLED: 'neutral',
  CLOSED: 'neutral',
  FAILED: 'danger',
  REVERSED: 'neutral',
}

/** Status history stores plain strings; an unknown one falls back to neutral. */
export const abbTone = (status: string | null | undefined): AbbTone =>
  (status && ABB_STATUS_TONE[status as AbbStatus]) || 'neutral'

/** Cooldown seconds when a refresh failed with the 429 BNPL_REFRESH_COOLDOWN body, else null. */
export function refreshCooldownSeconds(error: unknown): number | null {
  const e = error as { status?: number; payload?: any } | null
  if (e?.status !== 429) return null
  const n = Number(e.payload?.retryAfterSeconds ?? e.payload?.error?.retryAfterSeconds)
  return Number.isFinite(n) && n > 0 ? Math.ceil(n) : 1
}

/** Server message from an error body ({message} or {error:{message}}), if any. */
export function errorMessage(error: unknown): string | null {
  const p = (error as { payload?: any } | null)?.payload
  const m = p?.message ?? p?.error?.message
  return typeof m === 'string' && m ? m : null
}

const ymd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** yyyy-MM-dd bounds for the date dropdown (today / last 7 / last 30 days / custom). */
export function abbDateRange(
  filter: 'today' | '7' | '30' | 'custom' | null,
  customFrom: string,
  customTo: string,
  now = new Date(),
): { dateFrom?: string; dateTo?: string } {
  if (!filter) return {}
  if (filter === 'custom') return { dateFrom: customFrom || undefined, dateTo: customTo || undefined }
  const from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (filter === '7' ? 6 : filter === '30' ? 29 : 0))
  return { dateFrom: ymd(from), dateTo: ymd(now) }
}
