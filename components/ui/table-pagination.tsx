'use client'

import { HugeiconsIcon } from '@hugeicons/react'
import {
  ArrowLeft01Icon,
  ArrowLeftDoubleIcon,
  ArrowRight01Icon,
  ArrowRightDoubleIcon,
} from '@hugeicons/core-free-icons'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { useT } from '@/lib/i18n'

const PER_PAGE_OPTIONS = [10, 20, 50, 100]
const WINDOW = 5

/** Up to {@link WINDOW} page numbers around the current one; first/last buttons reach the ends. */
export function pageWindow(page: number, totalPages: number): number[] {
  const start = Math.max(1, Math.min(page - Math.floor(WINDOW / 2), totalPages - WINDOW + 1))
  return Array.from({ length: Math.min(WINDOW, totalPages) }, (_, i) => start + i)
}

/**
 * The one pagination bar for every table: range on the left, pages in the middle,
 * page size on the right (shown only when the page can change it).
 */
export function TablePagination({
  total,
  page,
  perPage,
  onChange,
  onPerPageChange,
  perPageOptions = PER_PAGE_OPTIONS,
  className,
}: {
  total: number
  page: number
  perPage: number
  onChange: (page: number) => void
  onPerPageChange?: (perPage: number) => void
  /** Page sizes offered; grids use multiples of their column count. */
  perPageOptions?: number[]
  className?: string
}) {
  const t = useT().common
  if (total <= 0) return null

  const totalPages = Math.max(1, Math.ceil(total / perPage))
  const current = Math.min(Math.max(1, page), totalPages)
  const from = (current - 1) * perPage + 1
  const to = Math.min(current * perPage, total)
  const go = (p: number) => {
    if (p !== current && p >= 1 && p <= totalPages) onChange(p)
  }

  const arrow = (icon: typeof ArrowLeft01Icon, label: string, target: number, disabled: boolean) => (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={() => go(target)}
      className="flex size-8 items-center justify-center rounded-lg text-[#00b4cc] transition-colors hover:bg-[#00b4cc]/10 disabled:pointer-events-none disabled:text-slate-300"
    >
      <HugeiconsIcon icon={icon} size={18} strokeWidth={1.8} />
    </button>
  )

  return (
    <nav
      aria-label="pagination"
      className={cn(
        'grid grid-cols-1 items-center gap-3 rounded-2xl border border-[rgb(1_23_41/0.08)] bg-white px-5 py-3 text-sm text-slate-600 sm:grid-cols-[1fr_auto_1fr]',
        className,
      )}
    >
      <span className="tabular-nums">
        {t.pageRange
          .replace('{from}', from.toLocaleString('az'))
          .replace('{to}', to.toLocaleString('az'))
          .replace('{total}', total.toLocaleString('az'))}
      </span>

      <div className="flex items-center justify-center gap-1">
        {arrow(ArrowLeftDoubleIcon, t.firstPage, 1, current === 1)}
        {arrow(ArrowLeft01Icon, t.prevPage, current - 1, current === 1)}
        <ul className="mx-2 flex items-center gap-1">
          {pageWindow(current, totalPages).map((p) => (
            <li key={p}>
              <button
                type="button"
                aria-current={p === current ? 'page' : undefined}
                onClick={() => go(p)}
                className={cn(
                  'h-8 min-w-8 rounded-lg px-2 tabular-nums transition-colors',
                  p === current
                    ? 'bg-[#00b4cc]/10 font-semibold text-[#00b4cc]'
                    : 'text-slate-600 hover:bg-slate-100',
                )}
              >
                {p}
              </button>
            </li>
          ))}
        </ul>
        {arrow(ArrowRight01Icon, t.nextPage, current + 1, current === totalPages)}
        {arrow(ArrowRightDoubleIcon, t.lastPage, totalPages, current === totalPages)}
      </div>

      {onPerPageChange ? (
        <div className="flex items-center justify-end gap-2">
          <Select value={String(perPage)} onValueChange={(value) => onPerPageChange(Number(value))}>
            <SelectTrigger
              size="sm"
              aria-label={`${perPage} ${t.perPage}`}
              className="cursor-pointer gap-1 rounded-lg border-transparent px-2 font-medium text-[#00b4cc] tabular-nums shadow-none hover:bg-[#00b4cc]/10 focus-visible:border-transparent focus-visible:ring-2 focus-visible:ring-[#00b4cc]/40 data-[state=open]:bg-[#00b4cc]/10 [&_svg]:text-[#00b4cc] [&_svg]:opacity-100"
            >
              <SelectValue>{perPage}</SelectValue>
            </SelectTrigger>
            <SelectContent align="end" className="min-w-24 rounded-xl border-[rgb(1_23_41/0.08)] bg-white">
              {perPageOptions.map((n) => (
                <SelectItem
                  key={n}
                  value={String(n)}
                  className="cursor-pointer rounded-lg px-3 py-2 text-slate-600 tabular-nums focus:bg-[#00b4cc]/10 focus:text-[#00b4cc] data-[state=checked]:font-semibold data-[state=checked]:text-[#00b4cc] [&_svg]:text-[#00b4cc]"
                >
                  {n}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {t.perPage}
        </div>
      ) : (
        <span aria-hidden className="hidden sm:block" />
      )}
    </nav>
  )
}
