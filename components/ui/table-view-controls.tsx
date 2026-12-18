'use client'

import { useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, Columns3, RotateCcw } from 'lucide-react'
import { cn } from '@/lib/utils'
import { TableCheckbox } from '@/components/ui/table-checkbox'

export type TableViewColumn = {
  id: string
  label: string
  reorderable?: boolean
  hideable?: boolean
}

/** ASPM-style bar: hint + “Table view” panel (visibility, reorder, reset). */
export function TableViewControls({
  columns,
  visibility = {},
  onVisibilityChange,
  onMove,
  onReset,
  hint,
  viewLabel,
  resetLabel,
  columnsLabel,
  visibleLabel,
  moveLeftLabel,
  moveRightLabel,
}: {
  columns: TableViewColumn[]
  visibility?: Record<string, boolean>
  onVisibilityChange: (next: Record<string, boolean>) => void
  onMove?: (fromId: string, toId: string) => void
  onReset: () => void
  hint: string
  viewLabel: string
  resetLabel: string
  columnsLabel: string
  visibleLabel: (count: number) => string
  moveLeftLabel: (column: string) => string
  moveRightLabel: (column: string) => string
}) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const visibleCount = columns.filter((column) => visibility[column.id] !== false).length

  useEffect(() => {
    if (!open) return
    function onDoc(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={rootRef} className="fn-view-bar">
      <span className="text-[12px] text-[#476c8c] dark:text-[#8fb1c6]">{hint}</span>
      <div className="relative">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
          className="fn-control"
        >
          <Columns3 className="h-3.5 w-3.5" aria-hidden />
          {viewLabel}
        </button>
        {open && (
          <div role="dialog" aria-label={viewLabel} className="fn-menu fn-pop-in is-right right-0 w-72 !overflow-hidden !p-0">
            <header className="flex items-center justify-between gap-2 border-b border-[#011729]/[0.08] py-1 pr-1.5">
              <span className="fn-menu-head">
                {columnsLabel} <span className="font-normal text-[#476c8c]/80">· {visibleLabel(visibleCount)}</span>
              </span>
              <button type="button" onClick={onReset} className="fn-control is-ghost !h-7 !px-2 !text-[12px]">
                <RotateCcw className="h-3 w-3" aria-hidden />
                {resetLabel}
              </button>
            </header>
            <div className="max-h-72 overflow-y-auto p-1">
              {columns.map((column, index) => {
                const checked = visibility[column.id] !== false
                const locked = column.hideable === false || (checked && visibleCount === 1)
                const canUp = !!onMove && index > 0 && column.reorderable !== false && columns[index - 1]?.reorderable !== false
                const canDown =
                  !!onMove && index < columns.length - 1 && column.reorderable !== false && columns[index + 1]?.reorderable !== false
                return (
                  <div
                    key={column.id}
                    className="fn-menu-item group !cursor-default"
                    style={{ animationDelay: `${Math.min(index, 10) * 18}ms` }}
                  >
                    <label className={cn('flex min-w-0 flex-1 items-center gap-2.5', locked ? 'cursor-not-allowed' : 'cursor-pointer')}>
                      <TableCheckbox
                        checked={checked}
                        disabled={locked}
                        aria-label={column.label}
                        onChange={() => onVisibilityChange({ ...visibility, [column.id]: !checked })}
                      />
                      <span className={cn('truncate', !checked && 'text-[#476c8c]')}>{column.label}</span>
                    </label>
                    <span className="flex shrink-0 gap-0.5 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100">
                      <button
                        type="button"
                        aria-label={moveLeftLabel(column.label)}
                        disabled={!canUp}
                        onClick={() => onMove?.(column.id, columns[index - 1].id)}
                        className="grid size-6 place-items-center rounded-md text-[#476c8c] hover:bg-[#011729]/[0.06] hover:text-[#14234b] disabled:opacity-30 disabled:hover:bg-transparent"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={moveRightLabel(column.label)}
                        disabled={!canDown}
                        onClick={() => onMove?.(column.id, columns[index + 1].id)}
                        className="grid size-6 place-items-center rounded-md text-[#476c8c] hover:bg-[#011729]/[0.06] hover:text-[#14234b] disabled:opacity-30 disabled:hover:bg-transparent"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
