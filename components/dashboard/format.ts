import { format, parseISO } from 'date-fns'

export const COLOR = {
  cyan: '#0891b2',
  violet: '#7c3aed',
  orange: '#ea580c',
  blue: '#2563eb',
  teal: '#0d9488',
  wine: '#9f1239',
  slate: '#64748b',
}

/** Whole number with a thousand separator, never "3.4k". */
export function formatCount(value: number | null | undefined): string {
  if (value == null) return '—'
  return Math.round(value).toLocaleString('en-US').replace(/,/g, ' ')
}

/** Rounded, for cards. */
export function formatManat(value: number): string {
  return `${formatCount(value)} ₼`
}

/** To the qəpik, for lists. */
export function formatMoney(value: number): string {
  const [whole, cents] = Math.abs(value).toFixed(2).split('.')
  const sign = value < 0 ? '−' : ''
  return `${sign}${formatCount(Number(whole))}${cents === '00' ? '' : `.${cents}`} ₼`
}

export function formatDay(value: string | null | undefined): string {
  return value ? format(parseISO(value), 'dd.MM.yyyy') : '—'
}

export function formatDateTime(value: string | null | undefined): string {
  return value ? format(parseISO(value), 'dd.MM.yyyy HH:mm') : '—'
}
