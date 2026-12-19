'use client'

import type { ReactNode } from 'react'
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { DashboardV2FinanceBlock } from '@/modules/dashboard/types'
import { COLOR, formatManat } from './format'

/** What is left of the money customers paid, and how income and gym obligations went day by day. */
export function NetRemainder({
  finance,
  labels,
  change,
}: {
  finance: DashboardV2FinanceBlock
  /** Name of each day */
  labels: string[]
  change: ReactNode
}) {
  const net = finance.netRemainder
  if (!net) return null
  const days = finance.incomeSparkline.map((income, i) => ({
    day: labels[i],
    income,
    obligation: finance.obligationSparkline[i] ?? 0,
  }))

  return (
    <section aria-label="Xalis qalıq" className="rounded-2xl border border-border bg-card p-5 lg:p-6">
      <h3 className="text-sm text-muted-foreground">Xalis qalıq</h3>
      <div className="mt-1 flex items-center gap-3">
        <p className="text-4xl font-semibold tracking-tight text-foreground">{formatManat(net.value)}</p>
        {change}
      </div>

      {days.length > 1 ? (
        <>
          <div className="mt-6 flex items-center gap-5 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded-full" style={{ background: COLOR.cyan }} aria-hidden="true" />
              Ümumi gəlir
              <strong className="font-medium text-foreground tabular-nums">{formatManat(net.revenue)}</strong>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded-full" style={{ background: COLOR.orange }} aria-hidden="true" />
              Zallara öhdəlik
              <strong className="font-medium text-foreground tabular-nums">{formatManat(net.gymObligation)}</strong>
            </span>
          </div>
          {/* Runs to the card's edges; the tooltip gives exact amounts, so there is no money axis. */}
          <div className="-mx-5 -mb-5 mt-4 h-64 lg:-mx-6 lg:-mb-6">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={days} margin={{ top: 8, right: 0, left: 0, bottom: 8 }} accessibilityLayer>
                <defs>
                  {[['net-income', COLOR.cyan], ['net-obligation', COLOR.orange]].map(([id, color]) => (
                    <linearGradient key={id} id={id} x1="0" x2="0" y1="0" y2="1">
                      <stop offset="0%" stopColor={color} stopOpacity={0.16} />
                      <stop offset="100%" stopColor={color} stopOpacity={0} />
                    </linearGradient>
                  ))}
                </defs>
                <XAxis
                  dataKey="day"
                  tickLine={false}
                  axisLine={false}
                  minTickGap={48}
                  tickMargin={8}
                  interval="preserveStartEnd"
                  tick={({ x, y, payload, index, visibleTicksCount }) => (
                    // The first and last dates sit inside the card instead of being cut at its edge.
                    <text
                      x={index === 0 ? Number(x) + 16 : index === visibleTicksCount - 1 ? Number(x) - 16 : x}
                      y={Number(y) + 4}
                      textAnchor={index === 0 ? 'start' : index === visibleTicksCount - 1 ? 'end' : 'middle'}
                      fontSize={12}
                      fill="var(--muted-foreground)"
                    >
                      {payload.value}
                    </text>
                  )}
                />
                {/* Hidden, but keeps zero in range so a small change never looks big. */}
                <YAxis hide domain={[0, 'auto']} />
                <Tooltip
                  cursor={{ stroke: 'var(--muted-foreground)', strokeDasharray: '3 3' }}
                  content={({ active, payload, label }) =>
                    active && payload?.length ? (
                      <div className="rounded-lg border border-border bg-card px-3 py-2 text-xs shadow-md">
                        <p className="mb-1 text-muted-foreground">{label}</p>
                        {payload.map((item) => (
                          <p key={String(item.dataKey)} className="flex items-center justify-between gap-5">
                            <span className="flex items-center gap-1.5 text-muted-foreground">
                              <span className="size-2 rounded-full" style={{ background: item.color }} />
                              {item.name}
                            </span>
                            <span className="font-medium text-foreground">{formatManat(Number(item.value))}</span>
                          </p>
                        ))}
                      </div>
                    ) : null
                  }
                />
                <Area dataKey="obligation" name="Zallara öhdəlik" type="monotone" stroke={COLOR.orange} strokeWidth={2} fill="url(#net-obligation)" isAnimationActive={false} activeDot={{ r: 4, strokeWidth: 2, stroke: 'var(--card)' }} />
                <Area dataKey="income" name="Ümumi gəlir" type="monotone" stroke={COLOR.cyan} strokeWidth={2} fill="url(#net-income)" isAnimationActive={false} activeDot={{ r: 4, strokeWidth: 2, stroke: 'var(--card)' }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </>
      ) : null}
    </section>
  )
}
