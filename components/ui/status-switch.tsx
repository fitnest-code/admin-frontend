'use client'

import { Loader2 } from 'lucide-react'
import { Switch } from '@/components/ui/switch'
import { cn } from '@/lib/utils'

/** The admin's rectangular switch look (6px track, 4px thumb). */
export const SWITCH_CLASS =
  'h-6 w-10 cursor-pointer rounded-[6px] border-0 [&>span]:rounded-[4px] data-[state=checked]:bg-[#00b4cc] data-[state=unchecked]:bg-slate-300 [&>span]:size-5 [&>span]:bg-white [&>span]:shadow [&>span]:data-[state=checked]:translate-x-[18px] [&>span]:data-[state=unchecked]:translate-x-0.5'

/** An on/off switch that stays locked (with a spinner) while its request is in flight, so it can't be spammed. */
export function StatusSwitch({
  checked,
  onToggle,
  busy = false,
  label,
  ariaLabel,
  showLabel = false,
}: {
  checked: boolean
  onToggle: () => void
  busy?: boolean
  label: string
  ariaLabel: string
  showLabel?: boolean
}) {
  return (
    <label className={cn('inline-flex items-center gap-2 text-[13px] font-medium text-[#476c8c]', busy ? 'cursor-wait' : 'cursor-pointer')}>
      <Switch
        checked={checked}
        disabled={busy}
        aria-busy={busy || undefined}
        onCheckedChange={onToggle}
        aria-label={ariaLabel}
        className={cn(SWITCH_CLASS, 'disabled:cursor-wait disabled:opacity-60')}
      />
      {busy && <Loader2 aria-hidden size={14} className="animate-spin text-[#94a3b8]" />}
      {showLabel ? label : <span className="sr-only">{label}</span>}
    </label>
  )
}
