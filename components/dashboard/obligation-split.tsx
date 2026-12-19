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
      <div className="flex h-3 gap-0.5" aria-hidden="true">
        {slices.map((slice, i) => (
          <div
            key={slice.key}
            onPointerEnter={() => setActive(i)}
            title={`${slice.name}: ${formatAmount(slice.amount)}`}
            className={cn(
              'min-w-1 rounded-[3px] transition-opacity duration-150 first:rounded-l-full last:rounded-r-full',
              active !== null && active !== i && 'opacity-40',
            )}
            style={{ width: `${percent(slice.amount)}%`, background: slice.color }}
          />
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
                'grid grid-cols-[auto_1fr_auto_auto] items-center gap-3 rounded-lg px-3 py-2 transition-colors',
                i === active && 'bg-secondary/60',
              )}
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
