'use client'

import { Check, X } from 'lucide-react'
import { toast } from 'sonner'
import { getT } from '@/lib/i18n'
import { cn } from '@/lib/utils'

export type ToastKind = 'success' | 'error'

const LOOK: Record<ToastKind, { tone: string; bar: string; badge: string; Icon: typeof Check }> = {
  success: { tone: 'text-[#16a34a]', bar: 'bg-[#16a34a]', badge: 'bg-[#16a34a]/10 text-[#16a34a]', Icon: Check },
  error: { tone: 'text-[#dc2626]', bar: 'bg-[#dc2626]', badge: 'bg-[#dc2626]/10 text-[#dc2626]', Icon: X },
}

/** The one notification card of the admin: close on the left, title and message, a round status mark, a coloured edge. */
function AppToast({ id, kind, message }: { id: string | number; kind: ToastKind; message: string }) {
  const t = getT()
  const { tone, bar, badge, Icon } = LOOK[kind]
  return (
    <div
      role={kind === 'error' ? 'alert' : 'status'}
      className="relative flex w-[360px] max-w-[calc(100vw-2rem)] items-center gap-3 overflow-hidden rounded-[6px] border border-[rgb(1_23_41/0.06)] bg-white py-4 pr-5 pl-3 font-sans shadow-[0_12px_28px_-12px_rgba(2,22,42,0.28)]"
    >
      <button
        type="button"
        onClick={() => toast.dismiss(id)}
        aria-label={t.common.close}
        className="flex size-7 shrink-0 cursor-pointer items-center justify-center self-start rounded-[4px] bg-[#f1f4f6] text-[#64748b] transition-colors outline-none hover:bg-[#e2e8ee] hover:text-[#14234b] focus-visible:ring-2 focus-visible:ring-[#00b4cc]/40"
      >
        <X size={14} />
      </button>
      <div className="min-w-0 flex-1">
        <p className={cn('text-[13px] font-medium', tone)}>{kind === 'success' ? t.common.toastSuccess : t.common.toastError}</p>
        <p className="mt-0.5 text-sm break-words text-[#14234b]">{message}</p>
      </div>
      <span aria-hidden className={cn('flex size-10 shrink-0 items-center justify-center rounded-full', badge)}>
        <Icon size={18} strokeWidth={2.5} />
      </span>
      <span aria-hidden className={cn('absolute inset-y-0 right-0 w-1', bar)} />
    </div>
  )
}

/** Last toast shown, to drop a copy fired in the same instant (React runs effects twice in development). */
let last = { key: '', at: 0, id: '' as string | number }
const SAME_INSTANT_MS = 300

/** Shows a notification in the top-right corner; errors stay a little longer to be read. Each real action gets its own toast. */
export function showToast(kind: ToastKind, message: unknown) {
  const text = typeof message === 'string' && message.trim() ? message : String(message ?? '') || getT().common.toastError
  const key = `${kind}:${text}`
  const now = Date.now()
  if (key === last.key && now - last.at < SAME_INSTANT_MS) return last.id
  const id = toast.custom((toastId) => <AppToast id={toastId} kind={kind} message={text} />, { duration: kind === 'error' ? 6000 : 4000 })
  last = { key, at: now, id }
  return id
}
