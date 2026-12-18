import { useId } from 'react'

/** Smooth filled trend line (crnet-aspm Trend). A flat line means no history yet. */
export function TrendLine({ values = [] }: { values?: number[] }) {
  const id = useId().replace(/:/g, '')
  const max = Math.max(1, ...values)
  const min = Math.min(...values, max)
  // Scale between the lowest and highest value, so small changes on a big total still show.
  const span = Math.max(1, max - min)
  const points = values.map((v, i) => [(i / Math.max(1, values.length - 1)) * 100, 29 - ((v - min) / span) * 24])
  const line = points.reduce((path, [x, y], i) => {
    if (!i) return `M${x} ${y.toFixed(2)}`
    const [px, py] = points[i - 1]
    const mid = (px + x) / 2
    return `${path} C${mid} ${py.toFixed(2)} ${mid} ${y.toFixed(2)} ${x} ${y.toFixed(2)}`
  }, '')
  return (
    <span aria-hidden className="fn-trend">
      <svg preserveAspectRatio="none" viewBox="0 0 100 32">
        {points.length > 1 ? (
          <>
            <defs>
              <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="var(--stat)" stopOpacity="0.28" />
                <stop offset="100%" stopColor="var(--stat)" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d={`${line} L100 32 L0 32 Z`} fill={`url(#${id})`} />
            <path className="fn-trend-line" d={line} vectorEffect="non-scaling-stroke" />
          </>
        ) : (
          <line className="fn-trend-empty" vectorEffect="non-scaling-stroke" x1="0" x2="100" y1="24" y2="24" />
        )}
      </svg>
    </span>
  )
}
