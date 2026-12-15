'use client'

import { useState } from 'react'
import Link from 'next/link'
import { cn } from '@/lib/utils'
import type { DashboardV2FinanceBlock } from '@/modules/dashboard/types'

/** One hue, dark to light by size; grey is everything else. */
const COLORS = ['#9a3412', '#ea580c', '#fb923c', '#fdc794']
const REST_COLOR = '#cbd5e1'

/** Which gyms the obligation goes to: the largest ones, and the rest together. */
export function ObligationSplit({
  finance,
  formatCount,
  formatAmount,
}: {
  finance: DashboardV2FinanceBlock
  formatCount: (value: number) => string
  formatAmount: (value: number) => string
}) {
  const [active, setActive] = useState(0)
  const total = finance.totalObligation
  const slices = finance.obligationGyms.map((gym, i) => ({
    key: String(gym.gymId),
    name: gym.gymName,
    href: `/gyms/${gym.gymId}`,
    note: [
      `${formatCount(gym.qrCount)} giriş`,
      gym.primaryGymSelectors > 0 ? `${formatCount(gym.primaryGymSelectors)} əsas zal` : null,
    ]
      .filter(Boolean)
      .join(' · '),
    amount: gym.amount,
    color: COLORS[i] ?? REST_COLOR,
  }))
  const rest = total - slices.reduce((sum, slice) => sum + slice.amount, 0)
  if (rest >= 1) {
    slices.push({ key: 'rest', name: 'Digər zallar', href: '/gyms', note: '', amount: rest, color: REST_COLOR })
  }
  if (total <= 0 || slices.length === 0) return null

  const percent = (amount: number) => (amount / total) * 100
  const shown = slices[active] ?? slices[0]
  let offset = 0

  return (
    <div className="grid items-center gap-6 rounded-2xl border border-border bg-card p-5 sm:grid-cols-[auto_1fr] lg:gap-12 lg:px-8">
      <div className="relative mx-auto size-44">
        <svg viewBox="0 0 120 120" className="size-full -rotate-90" aria-hidden="true">
          {slices.map((slice, i) => {
            const share = percent(slice.amount)
            const start = offset
            offset += share
            // A small gap keeps neighbours apart; a single slice closes the ring.
            const length = slices.length > 1 ? Math.max(share - 1, 0.5) : share
            return (
              <circle
                key={slice.key}
                cx="60" cy="60" r="50" fill="none" pathLength="100"
                stroke={slice.color}
                strokeWidth={i === active ? 16 : 12}
                strokeDasharray={`${length} ${100 - length}`}
                strokeDashoffset={-start}
                onPointerEnter={() => setActive(i)}
                className="transition-[stroke-width] duration-200 motion-reduce:transition-none"
              />
            )
          })}
        </svg>
        <div className="pointer-events-none absolute inset-8 flex flex-col items-center justify-center text-center">
          <span className="text-2xl font-semibold tracking-tight text-foreground">
            {percent(shown.amount).toFixed(0)}%
          </span>
          <span className="line-clamp-2 text-xs text-muted-foreground">{shown.name}</span>
        </div>
      </div>
      <ul className="min-w-0 text-sm">
        {slices.map((slice, i) => (
          <li key={slice.key} onPointerEnter={() => setActive(i)}>
            <Link
              href={slice.href}
              onFocus={() => setActive(i)}
              className={cn(
                'grid grid-cols-[auto_1fr_auto] items-center gap-3 rounded-lg px-3 py-2 transition-colors',
                i === active && 'bg-secondary/60',
              )}
            >
              <span className="size-2.5 rounded-full" style={{ background: slice.color }} aria-hidden="true" />
              <span className="min-w-0 sm:flex sm:items-baseline sm:gap-3">
                <span className="block truncate text-foreground">{slice.name}</span>
                <span className="block shrink-0 text-xs text-muted-foreground">{slice.note}</span>
              </span>
              <span className="font-medium text-foreground tabular-nums">{formatAmount(slice.amount)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
