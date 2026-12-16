'use client'

import { useState } from 'react'
import { CalendarDays, Check, ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'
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

/** The one date filter of the dashboard: named periods, and a range of one's own behind the last entry. */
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
  const [draft, setDraft] = useState<LocalDateRangeParams | null>(null)
  const selected = presets.find((preset) => isSame(presetRange(preset), range))
  const today = lastDays(1).dateTo
  const tooLong = draft !== null && dayCount(draft) > MAX_DAYS
  const valid = draft !== null && dayCount(draft) >= 1 && !tooLong && draft.dateTo <= today
  const rangeText = `${formatDay(range.dateFrom)} – ${formatDay(range.dateTo)}`

  function apply(next: LocalDateRangeParams) {
    onChange(next)
    setOpen(false)
  }

  const option = (active: boolean) =>
    cn(
      'flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors',
      active ? 'bg-[#00B4CC]/10 font-medium text-[#007f91]' : 'text-foreground hover:bg-secondary',
    )

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        setDraft(next && !selected ? range : null)
      }}
    >
      <PopoverTrigger
        aria-label={`${label}: ${selected ? PRESET_LABEL[selected] : rangeText}`}
        title={rangeText}
        className={cn(
          'relative z-10 inline-flex items-center gap-2 rounded-xl border border-border bg-card font-medium text-foreground transition-colors hover:border-[#00B4CC] data-[state=open]:border-[#00B4CC]',
          compact ? 'px-2.5 py-1 text-xs' : 'px-3 py-2 text-sm',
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
      <PopoverContent align="end" className="w-60 rounded-xl p-1.5">
        {presets.map((preset) => {
          const active = draft === null && preset === selected
          return (
            <button key={preset} type="button" aria-pressed={active} onClick={() => apply(presetRange(preset))} className={option(active)}>
              {PRESET_LABEL[preset]}
              {active ? <Check size={14} aria-hidden="true" /> : null}
            </button>
          )
        })}
        <button type="button" aria-expanded={draft !== null} onClick={() => setDraft(range)} className={option(draft !== null)}>
          Xüsusi aralıq
        </button>
        {draft ? (
          <form
            className="flex flex-col gap-2 px-3 pt-1 pb-2"
            onSubmit={(event) => {
              event.preventDefault()
              if (valid) apply(draft)
            }}
          >
            {(['dateFrom', 'dateTo'] as const).map((key) => (
              <label key={key} className="flex flex-col gap-1 text-xs text-muted-foreground">
                {key === 'dateFrom' ? 'Başlanğıc' : 'Son'}
                <input
                  type="date"
                  required
                  value={draft[key]}
                  min={key === 'dateTo' ? draft.dateFrom : undefined}
                  max={key === 'dateFrom' && draft.dateTo ? draft.dateTo : today}
                  onChange={(event) => setDraft({ ...draft, [key]: event.target.value })}
                  className="rounded-lg border border-border bg-card px-2.5 py-1.5 text-sm text-foreground outline-none focus:border-[#00B4CC]"
                />
              </label>
            ))}
            {tooLong ? <p className="text-xs text-destructive">Ən çoxu {MAX_DAYS} gün</p> : null}
            <button
              type="submit"
              disabled={!valid}
              className="mt-1 rounded-lg bg-[#007f91] py-2 text-sm font-medium text-white transition-colors hover:bg-[#006877] disabled:opacity-50"
            >
              Tətbiq et
            </button>
          </form>
        ) : null}
      </PopoverContent>
    </Popover>
  )
}
