import { endOfMonth, format, startOfMonth, subDays, subMonths } from 'date-fns'

export type DateRangePreset = 'today' | 'last7' | 'thisMonth' | 'lastMonth'

const ymd = (d: Date) => format(d, 'yyyy-MM-dd')

/** yyyy-MM-dd bounds (local calendar days) for a preset; `last7` is today plus the 6 days before it. */
export function presetRange(preset: DateRangePreset, now = new Date()): { from: string; to: string } {
  switch (preset) {
    case 'today':
      return { from: ymd(now), to: ymd(now) }
    case 'last7':
      return { from: ymd(subDays(now, 6)), to: ymd(now) }
    case 'thisMonth':
      return { from: ymd(startOfMonth(now)), to: ymd(endOfMonth(now)) }
    case 'lastMonth': {
      const prev = subMonths(now, 1)
      return { from: ymd(startOfMonth(prev)), to: ymd(endOfMonth(prev)) }
    }
  }
}

export const formatYmd = ymd

/** AZN amount with 2 decimals, e.g. "1 234,50 AZN". */
export const formatAzn = (value: number) =>
  `${(Number(value) || 0).toLocaleString('az', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} AZN`
