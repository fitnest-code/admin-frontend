import { useLayoutEffect, useRef, type DragEvent, type RefObject } from 'react'

// Ported from crnet-aspm src/lib/columnMotion.js.
// Columns slide quickly; the next swap may start once the last one is mostly there.
const COLUMN_DURATION = 150
const SETTLE = 70

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Slides table columns to their new place after a reorder. Cells carry `data-column`;
 * call `capture()` just before changing the order. `moving()` is true while they travel.
 */
export function useColumnMotion(rootRef: RefObject<HTMLElement | null>, orderKey: string) {
  const before = useRef<Map<string, number> | null>(null)
  const until = useRef(0)

  useLayoutEffect(() => {
    const from = before.current
    before.current = null
    if (!from || reduced()) return
    until.current = Date.now() + SETTLE
    rootRef.current?.querySelectorAll<HTMLElement>('[data-column]').forEach((cell) => {
      // Start from where the cell is on screen now, even mid-slide, so a quick second swap never snaps.
      cell.getAnimations().forEach((animation) => animation.cancel())
      const now = cell.getBoundingClientRect().left
      const delta = (from.get(cell.dataset.column!) ?? now) - now
      if (Math.abs(delta) > 0.5) {
        cell.animate([{ transform: `translateX(${delta}px)` }, { transform: 'none' }], {
          duration: COLUMN_DURATION,
          easing: 'cubic-bezier(.2, 0, 0, 1)',
        })
      }
    })
  }, [orderKey, rootRef])

  return {
    capture() {
      before.current = new Map(
        [...(rootRef.current?.querySelectorAll<HTMLElement>('[data-column]') ?? [])].map((cell) => [
          cell.dataset.column!,
          // On-screen position, including any slide still running.
          cell.getBoundingClientRect().left,
        ]),
      )
    },
    moving: () => Date.now() < until.current,
  }
}

/** Whether a drag over `target` has passed its middle, so swapping will not bounce back. */
export function passedMiddle(event: DragEvent<HTMLElement>, order: string[], dragging: string, target: string) {
  const box = event.currentTarget.getBoundingClientRect()
  const middle = box.left + box.width / 2
  return order.indexOf(dragging) < order.indexOf(target) ? event.clientX > middle : event.clientX < middle
}

/**
 * Slides rows to their new place when their order changes (e.g. after sorting).
 * Rows carry `data-row-id`; rows that were not on screen before rise in.
 */
export function useRowMotion(rootRef: RefObject<HTMLElement | null>, orderKey: string) {
  const seen = useRef(new Map<string, number>())

  useLayoutEffect(() => {
    const rows = [...(rootRef.current?.querySelectorAll<HTMLElement>('[data-row-id]') ?? [])]
    const reduce = reduced()
    const next = new Map<string, number>()
    // Relative to the table, so page scroll between loads is not mistaken for movement.
    const origin = rootRef.current?.querySelector('table')?.getBoundingClientRect().top ?? 0
    rows.forEach((row, index) => {
      row.getAnimations().forEach((animation) => animation.cancel())
      const top = row.getBoundingClientRect().top - origin
      const id = row.dataset.rowId!
      const known = seen.current.has(id)
      const delta = known ? seen.current.get(id)! - top : 0
      // Each row starts a little after the one above, capped so long pages stay quick.
      const delay = Math.min(index, 14) * 18
      if (!known && seen.current.size && !reduce) {
        row.animate([{ opacity: 0, transform: 'translateY(28px)' }, { opacity: 1, transform: 'none' }], {
          duration: 420, delay, easing: 'cubic-bezier(.2, 0, 0, 1)', fill: 'backwards',
        })
      } else if (delta && !reduce) {
        row.animate([{ transform: `translateY(${delta}px)` }, { transform: 'none' }], {
          duration: 640, delay, easing: 'cubic-bezier(.3, 0, .1, 1)', fill: 'backwards',
        })
      }
      next.set(id, top)
    })
    seen.current = next
  }, [orderKey, rootRef])
}

/** Drag the whole header cell, not just its small grip, so the column follows the pointer. */
export function dragHeaderCell(event: DragEvent<HTMLElement>) {
  const cell = event.currentTarget.closest<HTMLElement>('[data-column]')
  if (!cell) return
  const box = cell.getBoundingClientRect()
  event.dataTransfer.setDragImage(cell, event.clientX - box.left, event.clientY - box.top)
}
