'use client'

import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react'
import { useCountUp } from '@/lib/use-count-up'
import { TrendLine } from '@/components/ui/trend-line'
import { cn } from '@/lib/utils'

/** KPI card, after crnet-aspm's inventory summary: tinted icon, label, counting number. */
export function StatCard({
  icon,
  color,
  label,
  value,
  trend,
  trendStart,
  active,
  onClick,
  format,
}: {
  icon: IconSvgElement
  color: string
  label: string
  value: number
  trend?: number[]
  trendStart?: string
  active?: boolean
  onClick?: () => void
  /** Formats the counted number; defaults to whole numbers. */
  format?: (value: number) => string
}) {
  const shown = useCountUp(Number(value) || 0)
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn('fn-stat', active && 'is-active')}
      style={{ '--stat': color } as React.CSSProperties}
    >
      <span className="fn-stat-label">
        <span aria-hidden="true" className="fn-stat-icon">
          <HugeiconsIcon icon={icon} size={16} strokeWidth={1.8} />
        </span>
        {label}
      </span>
      <strong className="fn-stat-value">{format ? format(shown) : shown.toLocaleString('az')}</strong>
      <TrendLine values={trend} start={trendStart} />
    </button>
  )
}
