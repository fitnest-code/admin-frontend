'use client'

import { Fragment, useLayoutEffect, useRef, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown, GripVertical, Inbox, Loader2, type LucideIcon } from 'lucide-react'
import { dragHeaderCell, passedMiddle, useColumnMotion, useRowMotion } from '@/lib/column-motion'
import { cn } from '@/lib/utils'
import { TableCheckbox } from '@/components/ui/table-checkbox'
import { useT } from '@/lib/i18n'
import { columnResizeHandles } from '@/components/ui/column-resize-handle'
import { TableViewControls } from '@/components/ui/table-view-controls'
import {
  useAdminTableView,
  type AdminTableColumnDef,
} from '@/hooks/use-admin-table-view'

const CHECKBOX_COL = 48
/** A column fitted to its content grows to this at most; longer text ends in "…". */
const AUTO_MAX = 320
export type AdminDataTableColumn<T> = Omit<AdminTableColumnDef, 'label'> & {
  label: string
  /** Header content when plain text is not enough (e.g. a plan badge); label stays for menus and a11y. */
  header?: ReactNode
  render: (row: T) => ReactNode
  /** When set, header shows sort affordance; parent owns server/client sort. */
  sortState?: 'asc' | 'desc' | 'none'
  onSort?: () => void
  /** Loading placeholder shape; status-like column ids default to 'badge'. */
  skeleton?: 'text' | 'badge'
}

const BADGE_COLUMN = /status|subscription|role|result|bank/i

type SelectionConfig = {
  headerChecked: boolean
  headerIndeterminate?: boolean
  onToggleAll: () => void
  isSelectingAll?: boolean
  isRowSelected: (rowId: string | number) => boolean
  onToggleRow: (rowId: string | number) => void
}

/**
 * Shared FitNest admin table shell (ASPM column UX on HTML + Tailwind).
 * Pages keep their own data/pagination/sort hooks; this owns view chrome only.
 */
export function AdminDataTable<T>({
  storageKey,
  columns,
  rows,
  getRowId,
  selection,
  onRowClick,
  rowNote,
  isLoading,
  emptyTitle,
  emptyDescription,
  emptyAction,
  className,
  selectedCount = 0,
  selectedLabel,
  selectionActions,
  onClearSelection,
  fixed = false,
}: {
  /** Small fixed tables (a few rows, inline inputs): no view menu, column drag or resize. */
  fixed?: boolean
  storageKey: string
  columns: AdminDataTableColumn<T>[]
  rows: T[]
  getRowId: (row: T) => string | number
  selection?: SelectionConfig
  onRowClick?: (row: T) => void
  /** A warning shown across the table under the row */
  rowNote?: (row: T) => ReactNode
  isLoading?: boolean
  emptyTitle?: string
  emptyDescription?: string
  /** Optional button under the empty message, e.g. "Add trainer". */
  emptyAction?: ReactNode
  className?: string
  /** Bulk-action bar inside the card; slides open while rows are selected. */
  selectedCount?: number
  selectedLabel?: string
  selectionActions?: ReactNode
  onClearSelection?: () => void
}) {
  const t = useT()
  const viewColumns: AdminTableColumnDef[] = columns.map(
    ({ render: _r, sortState: _s, onSort: _o, skeleton: _k, header: _h, ...rest }) => rest,
  )

  const {
    scrollRef,
    allOrderedColumns,
    orderedColumns,
    displayWidths,
    setColumnWidths,
    setMeasuredWidths,
    visibility,
    setVisibility,
    moveColumn,
    resetTableView,
    draggingColumnId,
    setDraggingColumnId,
  } = useAdminTableView(storageKey, viewColumns, {
    checkboxWidth: selection ? CHECKBOX_COL : 0,
  })

  const orderedIds = orderedColumns.map((col) => col.id)
  const columnMotion = useColumnMotion(scrollRef, orderedIds.join())
  useRowMotion(scrollRef, rows.map(getRowId).join('\n'))
  const moveWithMotion = (fromId: string, toId: string) => {
    columnMotion.capture()
    moveColumn(fromId, toId)
  }
  const selectionOpen = Boolean(selectionActions) && selectedCount > 0

  // Fit each column to its widest header or cell: lay the table out at its natural width,
  // read the header cells, then restore, all before the browser paints.
  const tableRef = useRef<HTMLTableElement>(null)
  useLayoutEffect(() => {
    const table = tableRef.current
    if (!table || fixed || !rows.length) return
    const cols = [...table.querySelectorAll('col')]
    const saved = cols.map((col) => col.style.width)
    cols.forEach((col) => (col.style.width = ''))
    table.style.tableLayout = 'auto'
    table.style.width = 'max-content'
    const next: Record<string, number> = {}
    table.querySelectorAll<HTMLElement>('thead th[data-column]').forEach((th) => {
      const id = th.dataset.column!
      const max = columns.find((c) => c.id === id)?.maxWidth ?? AUTO_MAX
      next[id] = Math.min(max, Math.ceil(th.getBoundingClientRect().width) + 1)
    })
    table.style.tableLayout = 'fixed'
    table.style.width = ''
    cols.forEach((col, i) => (col.style.width = saved[i]))
    setMeasuredWidths((prev) =>
      Object.keys(next).every((id) => prev[id] === next[id]) && Object.keys(prev).length === Object.keys(next).length ? prev : next,
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-measure when the rows or the shown columns change
  }, [rows, orderedIds.join(), fixed])

  const visibleDefs = orderedColumns
    .map((col) => columns.find((c) => c.id === col.id))
    .filter(Boolean) as AdminDataTableColumn<T>[]

  const labeledForControls = allOrderedColumns.map((col) => ({
    id: col.id,
    label: col.label,
    reorderable: col.reorderable,
    hideable: col.hideable,
  }))

  // First load shows grey rows inside the real table; later loads keep the old rows.
  const showSkeleton = Boolean(isLoading) && !rows.length

  // No rows: keep the header so the reader still sees what the table holds.
  const showEmpty = !rows.length && !showSkeleton

  return (
    <div className={cn('fn-table fn-table-card w-full', className)}>
      {selectionActions ? (
        <div className="fn-selection-shell" data-open={selectionOpen} inert={!selectionOpen}>
          <div>
            <div className="fn-selection-bar">
              <strong aria-live="polite">
                {selectionOpen ? selectedLabel ?? t.modals.selectedCount.replace('{count}', String(selectedCount)) : '\u00a0'}
              </strong>
              <div className="flex flex-wrap items-center gap-2">
                {onClearSelection ? (
                  <button type="button" onClick={onClearSelection} className="fn-control is-ghost">
                    {t.reports.clear}
                  </button>
                ) : null}
                {selectionActions}
              </div>
            </div>
          </div>
        </div>
      ) : null}
      {fixed ? null : <TableViewControls
        columns={labeledForControls}
        visibility={visibility}
        onVisibilityChange={setVisibility}
        onMove={moveWithMotion}
        onReset={resetTableView}
        hint={t.lists.tableColumnHint}
        viewLabel={t.lists.tableView}
        resetLabel={t.lists.tableReset}
        columnsLabel={t.lists.tableColumns}
        visibleLabel={(count) => t.lists.tableVisible.replace('{count}', String(count))}
        moveLeftLabel={(column) => t.lists.tableMoveLeft.replace('{column}', column)}
        moveRightLabel={(column) => t.lists.tableMoveRight.replace('{column}', column)}
      />}
      <div ref={scrollRef} className="fn-table-scroll">
        <table ref={tableRef} className="w-full border-separate border-spacing-0" style={{ tableLayout: 'fixed' }}>
          <colgroup>
            {selection ? <col style={{ width: `${CHECKBOX_COL}px` }} /> : null}
            {visibleDefs.map((column) => (
              <col
                key={column.id}
                style={{ width: `${displayWidths[column.id] ?? column.defaultWidth ?? 160}px` }}
              />
            ))}
          </colgroup>
          <thead>
            <tr>
              {selection ? (
                <th className="px-3 py-3">
                  <div className="flex justify-center">
                    {selection.isSelectingAll ? (
                      <Loader2 className="h-4 w-4 animate-spin text-[#00B4CC]" />
                    ) : (
                      <TableCheckbox
                        aria-label="Select all rows on this page"
                        checked={selection.headerChecked}
                        indeterminate={selection.headerIndeterminate}
                        disabled={showSkeleton}
                        onChange={selection.onToggleAll}
                      />
                    )}
                  </div>
                </th>
              ) : null}
              {visibleDefs.map((column, index) => {
                const active = column.sortState === 'asc' || column.sortState === 'desc'
                return (
                  <th
                    key={column.id}
                    data-column={column.id}
                    onDragOver={(event) => {
                      if (!draggingColumnId) return
                      event.preventDefault()
                      event.dataTransfer.dropEffect = 'move'
                      // Swap live once the pointer passes the middle, as in crnet-aspm.
                      if (
                        draggingColumnId !== column.id &&
                        column.reorderable !== false &&
                        !columnMotion.moving() &&
                        passedMiddle(event, orderedIds, draggingColumnId, column.id)
                      ) {
                        moveWithMotion(draggingColumnId, column.id)
                      }
                    }}
                    onDrop={(event) => {
                      event.preventDefault()
                      setDraggingColumnId('')
                    }}
                    className={cn(
                      'relative',
                      active && '!text-[#14234b]',
                      draggingColumnId === column.id && 'is-dragging',
                    )}
                    title={fixed ? undefined : `${column.label}: drag edge to resize, grip to reorder`}
                  >
                    <div className="flex min-w-0 items-center gap-1 pr-2">
                      {!fixed && column.reorderable !== false ? (
                        <span
                          draggable
                          aria-label={`Reorder ${column.label}`}
                          onDragStart={(event) => {
                            event.stopPropagation()
                            event.dataTransfer.effectAllowed = 'move'
                            event.dataTransfer.setData('text/plain', column.id)
                            dragHeaderCell(event)
                            setDraggingColumnId(column.id)
                          }}
                          onDragEnd={() => setDraggingColumnId('')}
                          className="flex shrink-0 cursor-grab rounded-[4px] text-[#476c8c]/50 transition-colors hover:text-[#14234b] active:cursor-grabbing"
                          onMouseDown={(e) => e.stopPropagation()}
                          onClick={(e) => e.stopPropagation()}
                          title="Drag to reorder"
                        >
                          <GripVertical className="h-3.5 w-3.5" />
                        </span>
                      ) : null}
                      {column.sortable && column.onSort ? (
                        <button
                          type="button"
                          aria-pressed={active}
                          onClick={column.onSort}
                          className="flex min-w-0 flex-1 cursor-pointer items-center gap-1 rounded-md px-0.5 text-left hover:text-[#14234b]"
                        >
                          <span className="truncate">{column.label}</span>
                          {column.sortState === 'asc' ? (
                            <ArrowUp className="h-3.5 w-3.5 shrink-0 text-[#00B4CC]" />
                          ) : column.sortState === 'desc' ? (
                            <ArrowDown className="h-3.5 w-3.5 shrink-0 text-[#00B4CC]" />
                          ) : (
                            <ArrowUpDown className="h-3.5 w-3.5 shrink-0 text-foreground/35" />
                          )}
                        </button>
                      ) : (
                        <span className="min-w-0 flex-1 truncate">{column.header ?? column.label}</span>
                      )}
                    </div>
                    {fixed ? null : columnResizeHandles({
                      column,
                      columns: visibleDefs,
                      index,
                      widths: displayWidths,
                      onWidthsChange: setColumnWidths,
                    })}
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {showEmpty ? (
              <tr className="hover:!bg-transparent">
                <td colSpan={visibleDefs.length + (selection ? 1 : 0)} className="!p-0">
                  <TableEmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />
                </td>
              </tr>
            ) : showSkeleton
              ? Array.from({ length: 8 }, (_, i) => (
                  <tr key={`skeleton-${i}`} aria-hidden="true">
                    {selection ? (
                      <td>
                        <span className="fn-skeleton mx-auto !h-4 !w-4 !rounded-[5px]" />
                      </td>
                    ) : null}
                    {visibleDefs.map((column, c) => (
                      <td key={column.id} data-column={column.id}>
                        {(column.skeleton ?? (BADGE_COLUMN.test(column.id) ? 'badge' : 'text')) === 'badge' ? (
                          // Same box as StatusBadge: 26px high, 6px corners.
                          <span className="fn-skeleton !h-[26px] !rounded-[6px]" style={{ width: `${56 + ((i * 11 + c * 7) % 3) * 14}px` }} />
                        ) : (
                          <span className="fn-skeleton" style={{ width: `${45 + ((i * 7 + c * 13) % 40)}%` }} />
                        )}
                      </td>
                    ))}
                  </tr>
                ))
              : null}
            {rows.map((row) => {
              const rowId = getRowId(row)
              const note = rowNote?.(row)
              return (
                <Fragment key={rowId}>
                <tr
                  data-row-id={rowId}
                  onClick={(event) => {
                    const target = event.target as HTMLElement
                    if (target.closest('button, a, input, select, label')) return
                    onRowClick?.(row)
                  }}
                  className={cn(onRowClick && 'cursor-pointer')}
                >
                  {selection ? (
                    <td className="px-3 py-3">
                      <div className="flex justify-center">
                        <TableCheckbox
                          aria-label="Select row"
                          checked={selection.isRowSelected(rowId)}
                          onChange={() => selection.onToggleRow(rowId)}
                          onClick={(event) => event.stopPropagation()}
                        />
                      </div>
                    </td>
                  ) : null}
                  {visibleDefs.map((column) => (
                    <td key={column.id} data-column={column.id}>
                      {column.render(row)}
                    </td>
                  ))}
                </tr>
                {note ? (
                  <tr className="!bg-[#f5a524]/10">
                    <td colSpan={visibleDefs.length + (selection ? 1 : 0)} className="!h-auto !py-1.5 text-xs font-medium !text-[#a15c00]">
                      {note}
                    </td>
                  </tr>
                ) : null}
                </Fragment>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

/** Escape hatch for custom cell wrappers (badges etc.) that shouldn't force truncate wrapper. */
export function AdminDataTableCell({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return <div className={cn('min-w-0', className)}>{children}</div>
}

/** Empty view shared by every admin table, also usable inside hand-built tables. */
export function TableEmptyState({
  title,
  description,
  action,
  icon: Icon = Inbox,
  className,
}: {
  title?: string
  description?: string
  action?: ReactNode
  icon?: LucideIcon
  className?: string
}) {
  return (
    <div className={cn('flex flex-col items-center gap-1.5 px-6 py-14 text-center', className)}>
      <span aria-hidden className="mb-2 flex size-11 items-center justify-center rounded-full bg-[#f1f5f9] text-[#64748b]">
        <Icon size={20} strokeWidth={1.75} />
      </span>
      <p className="text-[15px] font-semibold text-[#0f172a]">{title || 'Məlumat yoxdur'}</p>
      <p className="max-w-sm text-sm text-[#64748b]">{description ?? 'Yeni məlumat əlavə edildikdə burada görünəcək.'}</p>
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  )
}
