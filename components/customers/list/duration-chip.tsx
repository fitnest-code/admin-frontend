import { cn } from '@/lib/utils'

/** Longer plans read a shade deeper, so 1, 3, 6 and 12 months tell apart at a glance; any other length takes the nearest step. */
const STEPS = [
  { upTo: 1, box: 'bg-[#00b4cc]/15 text-[#007a8a]', chip: 'bg-[#00b4cc]/[0.06]' },
  { upTo: 3, box: 'bg-[#00b4cc]/25 text-[#006b79]', chip: 'bg-[#00b4cc]/[0.08]' },
  { upTo: 6, box: 'bg-[#00a3b8] text-white', chip: 'bg-[#00b4cc]/10' },
  { upTo: Infinity, box: 'bg-[#14234b] text-white', chip: 'bg-[#14234b]/[0.07]' },
]

/** A plan length as a small rectangular chip: the month count in its own box, the unit beside it ("3 | aylıq"). */
export function DurationChip({ months, label }: { months: number; label: string }) {
  const step = STEPS.find((s) => months <= s.upTo)!
  const unit = label.replace(String(months), '').trim()
  return (
    <span title={label} className={cn('inline-flex h-7 items-center gap-1.5 rounded-[4px] py-0.5 pr-2 pl-0.5 text-[13px] whitespace-nowrap text-[#14234b]', step.chip)}>
      <span className={cn('flex h-6 min-w-6 items-center justify-center rounded-[3px] px-1 text-xs font-semibold tabular-nums', step.box)}>{months}</span>
      {unit}
    </span>
  )
}
