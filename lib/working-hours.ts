export type TimeRange = { startTime: string; endTime: string }

export const toMinutes = (time: string) => {
  const [h, m] = time.split(':').map(Number)
  return h * 60 + m
}

export const fromMinutes = (total: number) =>
  `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`

/** Every 15 minutes of the day, plus 23:59 so a gym can close at midnight. */
export const TIME_OPTIONS = [...Array.from({ length: 96 }, (_, i) => fromMinutes(i * 15)), '23:59']

/** First problem in one day's ranges, or null when they are all valid. */
export function dayRangeError(ranges: TimeRange[]): string | null {
  if (ranges.some((r) => toMinutes(r.endTime) <= toMinutes(r.startTime))) return 'Bağlanma vaxtı açılışdan sonra olmalıdır'
  const sorted = [...ranges].sort((a, b) => toMinutes(a.startTime) - toMinutes(b.startTime))
  for (let i = 1; i < sorted.length; i++) {
    if (toMinutes(sorted[i].startTime) < toMinutes(sorted[i - 1].endTime)) return 'Saatlar bir-biri ilə kəsişir'
  }
  return null
}

/**
 * Reads what a person typed as a time: "9" → 09:00, "930" / "9.30" / "9:30" → 09:30, "2215" → 22:15.
 * Returns null when it is not a real time of day.
 */
export function parseTyped(input: string): string | null {
  const text = input.trim()
  if (!text) return null
  let h: number, m: number
  const parts = text.split(/[:.\s]/).filter(Boolean)
  if (parts.length === 2 && parts.every((p) => /^\d{1,2}$/.test(p))) {
    ;[h, m] = parts.map(Number)
  } else if (/^\d{1,4}$/.test(text)) {
    h = Number(text.length <= 2 ? text : text.slice(0, text.length - 2))
    m = text.length <= 2 ? 0 : Number(text.slice(-2))
  } else return null
  return h <= 23 && m <= 59 ? fromMinutes(h * 60 + m) : null
}
