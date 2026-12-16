export type DashboardPeriod = 'daily' | 'weekly' | 'monthly' | 'yearly'

export type DashboardPeriodApi = 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY'

export function toApiPeriod(period: DashboardPeriod): DashboardPeriodApi {
  return period.toUpperCase() as DashboardPeriodApi
}

function formatISO(date: Date, isStart: boolean): string {
  const d = new Date(date)
  if (isStart) {
    d.setHours(0, 0, 0, 0)
  } else {
    d.setHours(23, 59, 59, 999)
  }
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

export interface DateRangeParams {
  startDate: string
  endDate: string
}

export interface LocalDateRangeParams {
  dateFrom: string
  dateTo: string
}

/** An ISO day moved by whole days. */
function shiftDay(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

/** Inclusive day range ending today (Asia/Baku), or `endingDaysAgo` days before. */
export function lastDays(days: number, endingDaysAgo = 0): LocalDateRangeParams {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Baku' }).format(new Date())
  const dateTo = shiftDay(today, -endingDaysAgo)
  return { dateFrom: shiftDay(dateTo, 1 - days), dateTo }
}

export type DatePreset =
  | 'TODAY'
  | 'YESTERDAY'
  | 'LAST_7_DAYS'
  | 'LAST_30_DAYS'
  | 'THIS_MONTH'
  | 'LAST_MONTH'
  | 'LAST_3_MONTHS'
  | 'THIS_YEAR'

/** The days behind a named period, the same ones the backend uses. */
export function presetRange(preset: DatePreset): LocalDateRangeParams {
  const today = lastDays(1).dateTo
  const firstOfMonth = `${today.slice(0, 8)}01`
  switch (preset) {
    case 'TODAY':
      return lastDays(1)
    case 'YESTERDAY':
      return lastDays(1, 1)
    case 'LAST_7_DAYS':
      return lastDays(7)
    case 'LAST_30_DAYS':
      return lastDays(30)
    case 'THIS_MONTH':
      return { dateFrom: firstOfMonth, dateTo: today }
    case 'LAST_MONTH': {
      const lastOfPrevious = shiftDay(firstOfMonth, -1)
      return { dateFrom: `${lastOfPrevious.slice(0, 8)}01`, dateTo: lastOfPrevious }
    }
    case 'LAST_3_MONTHS':
      return lastDays(90)
    case 'THIS_YEAR':
      return { dateFrom: `${today.slice(0, 4)}-01-01`, dateTo: today }
  }
}

/** Date windows for income / QR report queries (ISO LocalDateTime). */
export function getDateRangeForPeriod(period: DashboardPeriod): DateRangeParams {
  const end = new Date()
  const start = new Date()

  switch (period) {
    case 'daily':
      start.setDate(end.getDate() - 1)
      break
    case 'weekly':
      start.setDate(end.getDate() - 7)
      break
    case 'monthly':
      start.setMonth(end.getMonth() - 5)
      break
    case 'yearly':
      start.setMonth(end.getMonth() - 12)
      break
  }

  return {
    startDate: formatISO(start, true),
    endDate: formatISO(end, false),
  }
}

export function formatDashboardValue(value: number): string {
  const abs = Math.abs(value)
  if (abs >= 10_000) {
    return `${Math.round(value / 1000)}k`
  }
  if (abs >= 1000) {
    const k = value / 1000
    return Number.isInteger(k) ? `${k}k` : `${k.toFixed(1)}k`
  }
  return String(Math.round(value))
}

export function formatCurrencyCompact(value: number): string {
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1)}M`
  }
  if (value >= 1000) {
    return formatDashboardValue(value)
  }
  return value.toLocaleString(undefined, { maximumFractionDigits: 0 })
}

export function signedPercentageChange(
  percentageChange: number,
  isPositiveTrend: boolean,
): number {
  const magnitude = Math.abs(percentageChange)
  return isPositiveTrend ? magnitude : -magnitude
}
