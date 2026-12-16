'use client'

import { useId, useState } from 'react'

const WIDTH = 100
const HEIGHT = 32
const TOP = 3
const BOTTOM = 29
const MAX_BARS = 62

/**
 * Trend that runs to the edges of its card: a bar per day for what happens on a day, a filled line for a
 * running total. A dashed line means no history yet.
 * `labels` names each point in the hover tooltip.
 */
export function Trend({
  values,
  labels,
  format,
  kind = 'line',
}: {
  values?: number[] | null
  labels?: string[]
  format: (value: number) => string
  kind?: 'line' | 'bars'
}) {
  const id = useId()
  const [active, setActive] = useState<number | null>(null)

  if (!values || values.length < 2) {
    return (
      <div className="mt-auto h-16" aria-hidden="true">
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" className="h-full w-full">
          <line
            x1="0" x2={WIDTH} y1="24" y2="24"
            stroke="var(--metric)" strokeOpacity="0.35" strokeWidth="2" strokeDasharray="3 5"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      </div>
    )
  }

  // Zero stays in range, so a small change never looks like a big one.
  const max = Math.max(0, ...values)
  const min = Math.min(0, ...values)
  const span = max - min || 1
  // Past this many days a bar would be thinner than the gap beside it.
  const bars = kind === 'bars' && values.length <= MAX_BARS
  const slot = WIDTH / values.length
  const points = values.map((value, i) => ({
    x: bars ? (i + 0.5) * slot : (i / (values.length - 1)) * WIDTH,
    y: BOTTOM - ((value - min) / span) * (BOTTOM - TOP),
  }))
  const line = points.reduce((path, { x, y }, i) => {
    if (i === 0) return `M${x} ${y.toFixed(2)}`
    const prev = points[i - 1]
    const mid = (prev.x + x) / 2
    return `${path} C${mid} ${prev.y.toFixed(2)} ${mid} ${y.toFixed(2)} ${x} ${y.toFixed(2)}`
  }, '')
  const point = active === null ? null : points[active]

  return (
    <div
      className="relative mt-auto h-16 touch-pan-y"
      onPointerMove={(event) => {
        const box = event.currentTarget.getBoundingClientRect()
        const ratio = (event.clientX - box.left) / box.width
        const index = bars ? Math.floor(ratio * values.length) : Math.round(ratio * (values.length - 1))
        setActive(Math.min(values.length - 1, Math.max(0, index)))
      }}
      onPointerLeave={() => setActive(null)}
    >
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio="none"
        className="h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="var(--metric)" stopOpacity="0.2" />
            <stop offset="100%" stopColor="var(--metric)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {bars ? (
          points.map(({ x, y }, i) => (
            <rect
              key={i}
              x={x - slot * 0.36}
              width={slot * 0.72}
              // A day without anything keeps a thin mark, so the row of days stays readable.
              y={Math.min(y, BOTTOM - 0.8)}
              height={HEIGHT - Math.min(y, BOTTOM - 0.8)}
              fill="var(--metric)"
              fillOpacity={i === active ? 1 : values[i] === 0 ? 0.18 : 0.55}
            />
          ))
        ) : (
          <>
            <path d={`${line} L${WIDTH} ${HEIGHT} L0 ${HEIGHT} Z`} fill={`url(#${id})`} />
            <path
              d={line} fill="none" stroke="var(--metric)" strokeWidth="2.2" strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          </>
        )}
      </svg>
      {point && active !== null ? (
        <>
          {bars ? null : (
            <span
              className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card bg-[var(--metric)]"
              style={{ left: `${point.x}%`, top: `${(point.y / HEIGHT) * 100}%` }}
            />
          )}
          <span
            className="pointer-events-none absolute bottom-full mb-1 rounded-lg bg-foreground px-2 py-1 text-xs whitespace-nowrap text-background"
            style={{ left: `${point.x}%`, transform: `translateX(-${point.x}%)` }}
          >
            {labels?.[active] ? <span className="opacity-70">{labels[active]} </span> : null}
            <span className="font-semibold">{format(values[active])}</span>
          </span>
        </>
      ) : null}
    </div>
  )
}
