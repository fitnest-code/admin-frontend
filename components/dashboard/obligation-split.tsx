'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { DashboardV2FinanceBlock } from '@/modules/dashboard/types'

/** One hue, dark to light by size; grey is everything else. */
const COLORS = ['#7c2d12', '#9a3412', '#b6400e', '#c2410c', '#ea580c', '#f97316', '#fb923c', '#fdba74', '#fdc794', '#fed7aa']
const REST_COLOR = '#cbd5e1'

/** Which gyms the obligation goes to: the largest ones, and the rest together, on one bar. */
export function ObligationSplit({
  finance,
  formatCount,
  formatAmount,
}: {
  finance: DashboardV2FinanceBlock
  formatCount: (value: number) => string
  formatAmount: (value: number) => string
}) {
  const [active, setActive] = useState<number | null>(null)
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
  // Where each segment's middle sits along the bar, in percent.
  let before = 0
  const mids = slices.map((slice) => {
    const mid = percent(before + slice.amount / 2)
    before += slice.amount
    return mid
  })

  return (
    <div className="rounded-2xl border border-border bg-card p-5 lg:px-6">
      <div className="mb-3 flex justify-end">
        <Link
          href="/hesabatlar/zallar-uzre-odenis"
          className="inline-flex items-center gap-0.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          Zallar üzrə ödəniş
          <ChevronRight size={14} aria-hidden="true" />
        </Link>
      </div>
      {/* One bar for the whole obligation: a segment per gym, grey for the rest. */}
      <div className="flex h-7 items-center gap-0.5" aria-hidden="true" onPointerLeave={() => setActive(null)}>
        {slices.map((slice, i) => (
          // The whole 28px row is the hover target, so a thin segment is still easy to hit.
          <div
            key={slice.key}
            onPointerEnter={() => setActive(i)}
            className="relative flex h-full min-w-1.5 items-center"
            style={{ width: `${percent(slice.amount)}%` }}
          >
            <div
              className={cn(
                'w-full rounded-[3px] transition-[height,opacity] duration-150 motion-reduce:transition-none',
                active === i ? 'h-5' : 'h-3',
                active !== null && active !== i && 'opacity-30',
              )}
              style={{ background: slice.color }}
            />
            {active === i ? (
              <span
                className="pointer-events-none absolute bottom-full z-10 mb-1 rounded-lg bg-foreground px-2.5 py-1.5 text-xs whitespace-nowrap text-background shadow-md"
                // Near either end of the bar the tip aligns to that end, so it stays inside the card.
                style={
                  mids[i] < 15
                    ? { left: 0 }
                    : mids[i] > 85
                      ? { right: 0 }
                      : { left: '50%', transform: 'translateX(-50%)' }
                }
              >
                <span className="font-medium">{slice.name}</span>
                <span className="ml-2 opacity-70">{percent(slice.amount).toFixed(1)}%</span>
                <span className="ml-2 font-semibold tabular-nums">{formatAmount(slice.amount)}</span>
              </span>
            ) : null}
          </div>
        ))}
      </div>
      <ul className="mt-4 grid gap-x-8 text-sm lg:grid-cols-2" onPointerLeave={() => setActive(null)}>
        {slices.map((slice, i) => (
          <li key={slice.key} onPointerEnter={() => setActive(i)}>
            <Link
              href={slice.href}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
              className={cn(
                'grid grid-cols-[auto_1fr_auto_auto] items-center gap-3 rounded-lg px-3 py-2 transition-[background-color,opacity] duration-150',
                active !== null && active !== i && 'opacity-50',
              )}
              style={i === active ? { background: `color-mix(in srgb, ${slice.color} 14%, transparent)` } : undefined}
            >
              <span className="size-2.5 rounded-full" style={{ background: slice.color }} aria-hidden="true" />
              <span className="min-w-0 sm:flex sm:items-baseline sm:gap-3">
                <span className="block truncate text-foreground">{slice.name}</span>
                <span className="block shrink-0 text-xs text-muted-foreground">{slice.note}</span>
              </span>
              <span className="text-xs text-muted-foreground tabular-nums">{percent(slice.amount).toFixed(1)}%</span>
              <span className="w-24 text-right font-medium text-foreground tabular-nums">{formatAmount(slice.amount)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
