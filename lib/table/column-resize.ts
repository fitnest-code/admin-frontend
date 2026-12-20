/** Port of crnet-aspm columnResize — boundary resize + fair fill. */

export type ResizableColumnDef = {
  id: string
  defaultWidth?: number
  minWidth?: number
  maxWidth?: number
  resizable?: boolean
}

const DEFAULT_MIN = 80
const DEFAULT_MAX = 960
/** Spare px per column from which the spare is shared evenly instead of given to the last column. */
const SPREAD_FROM = 64

export function columnMinWidth(column?: ResizableColumnDef | null) {
  return column?.minWidth ?? DEFAULT_MIN
}

export function columnMaxWidth(column?: ResizableColumnDef | null) {
  return column?.maxWidth ?? DEFAULT_MAX
}

export function columnWidth(column: ResizableColumnDef | undefined | null, widths: Record<string, number> = {}) {
  if (!column) return DEFAULT_MIN
  const stored = widths[column.id]
  if (typeof stored === 'number' && Number.isFinite(stored)) return stored
  return column.defaultWidth || DEFAULT_MIN
}

/**
 * Move `delta` px across the boundary between left and right columns.
 * Positive delta grows left and shrinks right; each side clamped to min/max.
 */
export function applyBoundaryDelta(
  columns: ResizableColumnDef[],
  widths: Record<string, number>,
  leftId: string,
  rightId: string | null,
  delta: number,
): Record<string, number> {
  const byId = Object.fromEntries((columns || []).map((column) => [column.id, column]))
  const left = byId[leftId]
  if (!left || left.resizable === false) return widths

  const leftWidth = columnWidth(left, widths)
  const rounded = Math.round(delta)

  if (!rightId) {
    const next = Math.min(columnMaxWidth(left), Math.max(columnMinWidth(left), leftWidth + rounded))
    if (next === leftWidth) return widths
    return { ...widths, [leftId]: next }
  }

  const right = byId[rightId]
  if (!right || right.resizable === false) {
    const next = Math.min(columnMaxWidth(left), Math.max(columnMinWidth(left), leftWidth + rounded))
    if (next === leftWidth) return widths
    return { ...widths, [leftId]: next }
  }

  const rightWidth = columnWidth(right, widths)
  let d = rounded

  if (d > 0) {
    d = Math.min(d, columnMaxWidth(left) - leftWidth, rightWidth - columnMinWidth(right))
  } else if (d < 0) {
    d = -Math.min(-d, leftWidth - columnMinWidth(left), columnMaxWidth(right) - rightWidth)
  }

  if (d === 0) return widths
  return {
    ...widths,
    [leftId]: leftWidth + d,
    [rightId]: rightWidth - d,
  }
}

/** Clamp each width, then shrink to fit the container or give its spare room to one column. */
export function layoutColumnWidths(
  columns: ResizableColumnDef[],
  widths: Record<string, number>,
  containerWidth: number,
): Record<string, number> {
  const list = columns || []
  const next: Record<string, number> = {}
  let total = 0
  for (const column of list) {
    const width = Math.min(
      columnMaxWidth(column),
      Math.max(columnMinWidth(column), columnWidth(column, widths)),
    )
    next[column.id] = width
    total += width
  }

  if (!containerWidth || !list.length || containerWidth === total) {
    return next
  }

  // Saved widths wider than the row (a smaller window, a wider sidebar): shrink the resizable
  // columns, each in proportion to its room above its minimum, so the table stays inside the row.
  if (total > containerWidth) {
    let excess = total - Math.floor(containerWidth)
    const shrinkers = list.filter((column) => column.resizable !== false)
    const slack = (column: ResizableColumnDef) => next[column.id] - columnMinWidth(column)
    const totalSlack = shrinkers.reduce((sum, column) => sum + slack(column), 0)
    if (totalSlack <= excess) {
      // Even at their minimums the columns do not fit; the table scrolls instead.
      for (const column of shrinkers) next[column.id] = columnMinWidth(column)
      return next
    }
    let taken = 0
    for (const column of shrinkers) {
      const cut = Math.floor((slack(column) * excess) / totalSlack)
      next[column.id] -= cut
      taken += cut
    }
    // Rounding leftovers, a pixel at a time from columns that still have room.
    excess -= taken
    for (const column of shrinkers) {
      if (excess <= 0) break
      if (slack(column) > 0) {
        next[column.id] -= 1
        excess -= 1
      }
    }
    return next
  }

  // A little spare room goes to the last column, so the others stay as wide as their content;
  // a lot of it (a table with few columns) is shared evenly, so the columns spread across the row.
  const growers = list.filter((column) => column.resizable !== false)
  if (!growers.length) return next
  const spare = Math.floor(containerWidth - total)
  const share = spare / growers.length >= SPREAD_FROM ? Math.floor(spare / growers.length) : 0
  for (const column of growers) next[column.id] += share
  next[growers[growers.length - 1].id] += spare - share * growers.length

  return next
}

export function commitDisplayWidths(
  columns: ResizableColumnDef[],
  displayWidths: Record<string, number>,
): Record<string, number> {
  const next: Record<string, number> = {}
  for (const column of columns || []) {
    next[column.id] = columnWidth(column, displayWidths)
  }
  return next
}
