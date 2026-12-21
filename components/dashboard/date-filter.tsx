'use client'

import { useState } from 'react'
import { format } from 'date-fns'
import { az } from 'date-fns/locale'
import type { DateRange } from 'react-day-picker'
import { CalendarDays, ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'
import { CONTROL } from '@/components/layout/header'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { lastDays, presetRange, type DatePreset, type LocalDateRangeParams } from '@/modules/dashboard/period'
import { formatDay } from './format'

const PRESET_LABEL: Record<DatePreset, string> = {
  TODAY: 'Bu gün',
  YESTERDAY: 'Dünən',
  LAST_7_DAYS: 'Son 7 gün',
  LAST_30_DAYS: 'Son 30 gün',
  THIS_MONTH: 'Bu ay',
  LAST_MONTH: 'Keçən ay',
  LAST_3_MONTHS: 'Son 3 ay',
  THIS_YEAR: 'Bu il',
}

export const ALL_PRESETS = Object.keys(PRESET_LABEL) as DatePreset[]

/** Longest period the backend accepts. */
const MAX_DAYS = 366

function isSame(a: LocalDateRangeParams, b: LocalDateRangeParams) {
  return a.dateFrom === b.dateFrom && a.dateTo === b.dateTo
}

function dayCount({ dateFrom, dateTo }: LocalDateRangeParams) {
  return (Date.parse(dateTo) - Date.parse(dateFrom)) / 86_400_000 + 1
}

/** "2026-12-19" as a local Date, so the calendar shows that very day. */
const toDate = (day: string) => new Date(`${day}T00:00:00`)
const toDay = (date: Date) => format(date, 'yyyy-MM-dd')

const toPicker = ({ dateFrom, dateTo }: LocalDateRangeParams): DateRange => ({ from: toDate(dateFrom), to: toDate(dateTo) })

/** The one date filter of the dashboard: named periods on the left, a two-month range calendar on the right. */
export function DateFilter({
  range,
  onChange,
  presets = ALL_PRESETS,
  label = 'Dövr',
  compact = false,
}: {
  range: LocalDateRangeParams
  onChange: (range: LocalDateRangeParams) => void
  presets?: DatePreset[]
  label?: string
  /** Smaller button, for use inside a card */
  compact?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<DateRange | undefined>(() => toPicker(range))
  const today = lastDays(1).dateTo
  const selected = presets.find((preset) => isSame(presetRange(preset), range))
  const rangeText = `${formatDay(range.dateFrom)} – ${formatDay(range.dateTo)}`

  // One click picks a single day; the second click closes the range.
  const next: LocalDateRangeParams | null = draft?.from
    ? { dateFrom: toDay(draft.from), dateTo: toDay(draft.to ?? draft.from) }
    : null
  const draftPreset = next ? presets.find((preset) => isSame(presetRange(preset), next)) : undefined
  const tooLong = next !== null && dayCount(next) > MAX_DAYS
  const valid = next !== null && !tooLong && next.dateTo <= today

  function setField(key: keyof LocalDateRangeParams, value: string) {
    if (!value) return
    const current = next ?? range
    const updated = { ...current, [key]: value }
    // Keep from ≤ to while typing either end.
    if (updated.dateFrom > updated.dateTo) updated[key === 'dateFrom' ? 'dateTo' : 'dateFrom'] = value
    setDraft(toPicker(updated))
  }

  return (
    <Popover
      open={open}
      onOpenChange={(isOpen) => {
        setOpen(isOpen)
        if (isOpen) setDraft(toPicker(range))
      }}
    >
      <PopoverTrigger
        aria-label={`${label}: ${selected ? PRESET_LABEL[selected] : rangeText}`}
        title={rangeText}
        className={cn(
          compact
            ? 'relative z-10 inline-flex items-center gap-2 rounded-xl border border-border bg-card px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:border-[#00B4CC] data-[state=open]:border-[#00B4CC]'
            : cn(CONTROL, 'relative z-10 gap-2 px-3.5 text-sm font-medium'),
        )}
      >
        {compact ? null : <CalendarDays size={15} className="text-muted-foreground" aria-hidden="true" />}
        {selected ? PRESET_LABEL[selected] : rangeText}
        <ChevronDown
          size={14}
          aria-hidden="true"
          className={cn('text-muted-foreground transition-transform', open && 'rotate-180')}
        />
      </PopoverTrigger>
      <PopoverContent align="end" className="w-auto max-w-[calc(100vw-1rem)] overflow-hidden rounded-2xl p-0">
        <div className="flex flex-col sm:flex-row">
          <ul className="flex gap-1 overflow-x-auto border-b border-border p-2 sm:w-40 sm:flex-col sm:border-r sm:border-b-0">
            {presets.map((preset) => (
              <li key={preset}>
                <button
                  type="button"
                  aria-pressed={preset === draftPreset}
                  onClick={() => setDraft(toPicker(presetRange(preset)))}
                  className={cn(
                    'w-full whitespace-nowrap rounded-lg px-3 py-2 text-left text-sm transition-colors',
                    preset === draftPreset
                      ? 'bg-secondary font-medium text-foreground'
                      : 'text-muted-foreground hover:bg-secondary/60 hover:text-foreground',
                  )}
                >
                  {PRESET_LABEL[preset]}
                </button>
              </li>
            ))}
          </ul>
          <div className="flex flex-col">
            <Calendar
              mode="range"
              numberOfMonths={2}
              locale={az}
              selected={draft}
              onSelect={setDraft}
              defaultMonth={draft?.to ? new Date(draft.to.getFullYear(), draft.to.getMonth() - 1) : undefined}
              disabled={{ after: toDate(today) }}
              className={cn(
                'p-4 [--cell-size:--spacing(9)]',
                // House teal instead of the near-black primary.
                '**:data-[range-start=true]:bg-[#007f91] **:data-[range-end=true]:bg-[#007f91] **:data-[selected-single=true]:bg-[#007f91]',
                '**:data-[range-middle=true]:bg-[#00B4CC]/10 **:data-[range-middle=true]:text-foreground',
              )}
            />
            <form
              className="flex flex-wrap items-center gap-2 border-t border-border p-3"
              onSubmit={(event) => {
                event.preventDefault()
                if (valid && next) {
                  onChange(next)
                  setOpen(false)
                }
              }}
            >
              {(['dateFrom', 'dateTo'] as const).map((key, i) => (
                <div key={key} className="contents">
                  {i === 1 ? <span className="text-muted-foreground">–</span> : null}
                  <input
                    type="date"
                    aria-label={key === 'dateFrom' ? 'Başlanğıc' : 'Son'}
                    value={next?.[key] ?? ''}
                    max={today}
                    onChange={(event) => setField(key, event.target.value)}
                    className="h-9 rounded-lg border border-border bg-card px-2.5 text-sm text-foreground tabular-nums outline-none focus:border-[#00B4CC]"
                  />
                </div>
              ))}
              {tooLong ? <span className="text-xs text-destructive">Ən çoxu {MAX_DAYS} gün</span> : null}
              <div className="ml-auto flex gap-2">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="h-9 rounded-lg border border-border px-3.5 text-sm font-medium text-foreground hover:bg-secondary"
                >
                  Ləğv et
                </button>
                <button
                  type="submit"
                  disabled={!valid}
                  className="h-9 rounded-lg bg-[#007f91] px-4 text-sm font-medium text-white transition-colors hover:bg-[#006877] disabled:opacity-50"
                >
                  Tətbiq et
                </button>
              </div>
            </form>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}
