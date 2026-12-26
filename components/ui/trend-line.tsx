'use client'

import { useId, useState, type PointerEvent } from 'react'

const H = 32

/**
 * Smooth filled trend line (crnet-aspm Trend). Hover shows the day (dd.MM) and its value.
 * Days are counted back from `end` (the last point): a series can be shorter than the window
 * when its history starts later, but it always ends on `end`.
 */
export function TrendLine({ values = [], end }: { values?: number[]; end?: string }) {
  const id = useId().replace(/:/g, '')
  const [hover, setHover] = useState<number | null>(null)
  const max = Math.max(1, ...values)
  const min = Math.min(...values, max)
  // Scale between the lowest and highest value, so small changes on a big total still show.
  const span = Math.max(1, max - min)
  const points = values.map((v, i) => [(i / Math.max(1, values.length - 1)) * 100, H - 3 - ((v - min) / span) * 24])
  const line = points.reduce((path, [x, y], i) => {
    if (!i) return `M${x} ${y.toFixed(2)}`
    const [px, py] = points[i - 1]
    const mid = (px + x) / 2
    return `${path} C${mid} ${py.toFixed(2)} ${mid} ${y.toFixed(2)} ${x} ${y.toFixed(2)}`
  }, '')
  const canHover = points.length > 1 && !!end

  function onMove(event: PointerEvent<HTMLSpanElement>) {
    const box = event.currentTarget.getBoundingClientRect()
    const ratio = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width))
    setHover(Math.round(ratio * (points.length - 1)))
  }

  const point = hover == null ? null : points[hover]
  return (
    <span
      className="fn-trend"
      onPointerMove={canHover ? onMove : undefined}
      onPointerLeave={canHover ? () => setHover(null) : undefined}
    >
      <svg aria-hidden preserveAspectRatio="none" viewBox={`0 0 100 ${H}`}>
        {points.length > 1 ? (
          <>
            <defs>
              <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="var(--stat)" stopOpacity="0.28" />
                <stop offset="100%" stopColor="var(--stat)" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d={`${line} L100 ${H} L0 ${H} Z`} fill={`url(#${id})`} />
            <path className="fn-trend-line" d={line} vectorEffect="non-scaling-stroke" />
            {point && <line className="fn-trend-cursor" x1={point[0]} x2={point[0]} y1="0" y2={H} vectorEffect="non-scaling-stroke" />}
          </>
        ) : (
          <line className="fn-trend-empty" vectorEffect="non-scaling-stroke" x1="0" x2="100" y1="24" y2="24" />
        )}
      </svg>
      {point && end && hover != null && (
        <>
          <span className="fn-trend-dot" style={{ left: `${point[0]}%`, top: `${(point[1] / H) * 100}%` }} />
          {/* Slides by its own width, so a long value stays 6px inside a narrow card. */}
          <span
            className="fn-trend-tip"
            style={{ left: `calc(6px + (100% - 12px) * ${point[0] / 100})`, transform: `translateX(-${point[0]}%)` }}
          >
            <span>{dayMonth(end, hover - (values.length - 1))}</span>
            <strong>{values[hover].toLocaleString('az')}</strong>
          </span>
        </>
      )}
    </span>
  )
}

/** `iso` is a day (yyyy-MM-dd); the result is that day plus `offset`, as dd.MM. */
function dayMonth(iso: string, offset: number) {
  const [y, m, d] = iso.split('-').map(Number)
  const day = new Date(Date.UTC(y, m - 1, d + offset))
  return `${String(day.getUTCDate()).padStart(2, '0')}.${String(day.getUTCMonth() + 1).padStart(2, '0')}`
}
