'use client'

import type { ReactNode } from 'react'
import { AlertCircle, Inbox, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * Shared look for the gym creation steps: one header, one field style, one footer.
 * Rectangular like the rest of the admin (6px boxes, 4px inner parts).
 */

/** Text inputs, selects and textareas. Add FIELD_ERROR when the field is invalid. */
export const FIELD =
  'h-11 w-full rounded-[6px] border border-[#dfe5eb] bg-white px-3.5 text-[14px] font-medium text-[#14234b] outline-none transition-[border-color,box-shadow] placeholder:font-normal placeholder:text-[#94a3b8] hover:border-[#c9d3dc] focus:border-[#00b4cc] focus:ring-3 focus:ring-[#00b4cc]/15 disabled:cursor-not-allowed disabled:bg-[#f6f8fa]'
export const FIELD_ERROR = 'border-[#e5484d] hover:border-[#e5484d] focus:border-[#e5484d] focus:ring-[#e5484d]/15'
export const TEXTAREA = cn(FIELD, 'h-auto min-h-[110px] resize-y py-3 leading-relaxed')

/** A selectable box (category, day, gender, service...). */
export const CHOICE =
  'inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-[6px] border border-[#dfe5eb] bg-white px-3.5 text-[13px] font-medium text-[#14234b] transition-colors hover:border-[#00b4cc]/60 hover:bg-[#00b4cc]/[0.04] disabled:cursor-not-allowed disabled:opacity-50'
export const CHOICE_ON = 'border-[#00b4cc] bg-[#00b4cc]/10 text-[#006b79] hover:bg-[#00b4cc]/15'

export const PRIMARY_BUTTON =
  'inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-[6px] bg-[#00b4cc] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#00a3b8] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60'

/** Same box as PRIMARY_BUTTON, outlined: for the less important action next to it. */
export const SECONDARY_BUTTON =
  'inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-[6px] border border-[#dfe5eb] bg-white px-4 text-[13px] font-semibold text-[#14234b] transition-colors hover:border-[#c9d3dc] hover:bg-[#f6f8fa] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60'

export function StepHeader({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#eef1f4] pb-4">
      <div className="flex min-w-0 flex-col gap-1">
        <h2 className="text-[18px] leading-7 font-semibold text-[#14234b]">{title}</h2>
        {hint ? <p className="animate-in fade-in text-[13px] leading-5 text-[#64748b] duration-300 motion-reduce:animate-none">{hint}</p> : null}
      </div>
      {action}
    </div>
  )
}

/** A titled group of fields inside a step. */
export function Section({ title, hint, action, children, className }: { title: string; hint?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn('flex flex-col gap-4', className)}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h3 className="text-[15px] leading-6 font-semibold text-[#14234b]">{title}</h3>
          {hint ? <p className="text-[12.5px] leading-5 text-[#64748b]">{hint}</p> : null}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}

export function Field({ label, required, error, hint, children, className }: { label: string; required?: boolean; error?: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn('flex flex-col gap-1.5', className)}>
      <span className="text-[13px] leading-5 font-medium text-[#476c8c]">
        {label}
        {required ? <span className="ml-0.5 text-[#e5484d]">*</span> : null}
      </span>
      {children}
      {error ? (
        <span role="alert" className="flex items-center gap-1 text-[12px] font-medium text-[#c62a2f]">
          <AlertCircle size={12} /> {error}
        </span>
      ) : hint ? (
        <span className="text-[12px] text-[#94a3b8]">{hint}</span>
      ) : null}
    </label>
  )
}

/** A dashed box for "nothing added yet". */
/** Nothing here yet: the same view as an empty table (round icon, title, a line under it, an action). */
export function EmptyBox({ icon, text, description, action }: { icon?: ReactNode; text: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-1.5 px-6 py-14 text-center">
      <span aria-hidden className="mb-2 flex size-11 items-center justify-center rounded-full bg-[#f1f5f9] text-[#64748b] [&>svg]:size-5">
        {icon ?? <Inbox strokeWidth={1.75} />}
      </span>
      <p className="text-[15px] font-semibold text-[#0f172a]">{text}</p>
      {description ? <p className="max-w-sm text-sm text-[#64748b]">{description}</p> : null}
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  )
}

/** Every step ends the same way: reset on the left, the next step on the right. */
export function StepFooter({ onReset, onNext, busy = false, idle = false, resetIdle = false, nextLabel = 'Növbəti', resetLabel = 'Sıfırla' }: { onReset?: () => void; onNext: () => void; busy?: boolean; /** nothing to submit yet: the primary button is disabled */ idle?: boolean; /** nothing to undo: the secondary button is disabled */ resetIdle?: boolean; nextLabel?: string; resetLabel?: string }) {
  return (
    <div className="mt-2 flex items-center justify-between gap-3 border-t border-[#eef1f4] pt-5">
      {onReset ? (
        <button type="button" onClick={onReset} disabled={busy || resetIdle} className={cn(SECONDARY_BUTTON, 'min-w-[160px]')}>
          {resetLabel}
        </button>
      ) : (
        <span />
      )}
      <button type="button" onClick={onNext} disabled={busy || idle} aria-busy={busy || undefined} className={cn(PRIMARY_BUTTON, 'min-w-[160px]')}>
        {busy ? <Loader2 size={16} className="animate-spin" /> : null}
        {nextLabel}
      </button>
    </div>
  )
}
