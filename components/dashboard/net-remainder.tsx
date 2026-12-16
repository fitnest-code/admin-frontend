'use client'

import type { ReactNode } from 'react'
import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { DashboardV2FinanceBlock } from '@/modules/dashboard/types'
import { COLOR, formatManat } from './format'

function Term({ label, value, color, strong }: { label: string; value: number; color?: string; strong?: boolean }) {
  return (
    <div>
      <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
        {color ? <span className="size-2 rounded-full" style={{ background: color }} aria-hidden="true" /> : null}
        {label}
      </dt>
      <dd className={strong ? 'text-lg font-semibold text-foreground' : 'text-lg text-foreground'}>
        {formatManat(value)}
      </dd>
    </div>
  )
}

function Sign({ children }: { children: string }) {
  return (
    <span className="self-end pb-0.5 text-lg text-muted-foreground" aria-hidden="true">
      {children}
    </span>
  )
}

/** What is left of the money customers paid, step by step, and how it went day by day. */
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
  const parts = [
    { label: 'Geri qaytarma', value: net.refundAmount, color: COLOR.wine },
    { label: 'Zallara öhdəlik', value: net.gymObligation, color: COLOR.orange },
    { label: 'Xalis qalıq', value: Math.max(0, net.value), color: COLOR.teal },
  ]
  // In a loss the costs are more than what was paid, and the bar shows them in full.
  const whole = Math.max(net.paidAmount, net.refundAmount + net.gymObligation)
  const days = finance.incomeSparkline.map((income, i) => ({
    day: labels[i],
    income,
    obligation: finance.obligationSparkline[i] ?? 0,
  }))

  return (
    <section aria-label="Xalis qalıq" className="rounded-2xl border border-border bg-card p-5 lg:p-6">
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
        <div>
          <h3 className="text-sm text-muted-foreground">Xalis qalıq</h3>
          <div className="mt-1 flex items-center gap-3">
            <p className="text-4xl font-semibold tracking-tight text-foreground">{formatManat(net.value)}</p>
            {change}
          </div>
        </div>
        <dl className="flex flex-wrap gap-x-4 gap-y-3">
          <Term label="Ödənilən" value={net.paidAmount} />
          <Sign>−</Sign>
          <Term label="Geri qaytarma" value={net.refundAmount} color={COLOR.wine} />
          <Sign>=</Sign>
          <Term label="Ümumi gəlir" value={net.revenue} strong />
          <Sign>−</Sign>
          <Term label="Zallara öhdəlik" value={net.gymObligation} color={COLOR.orange} />
          <Sign>=</Sign>
          <Term label="Xalis qalıq" value={net.value} color={COLOR.teal} strong />
        </dl>
      </div>

      {whole > 0 ? (
        <div className="mt-5 flex h-7 gap-0.5 overflow-hidden rounded-lg" aria-hidden="true">
          {parts
            .filter((part) => part.value > 0)
            .map((part) => {
              const percent = (part.value / whole) * 100
              return (
                <div
                  key={part.label}
                  title={`${part.label}: ${formatManat(part.value)}`}
                  className="flex min-w-1 items-center justify-center overflow-hidden text-xs font-medium text-white transition-[width] duration-500 motion-reduce:transition-none"
                  style={{ width: `${percent}%`, background: part.color }}
                >
                  {percent >= 6 ? `${percent.toFixed(0)}%` : null}
                </div>
              )
            })}
        </div>
      ) : null}

      {days.length > 1 ? (
        <>
          <div className="mt-6 flex items-center gap-5 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded-full" style={{ background: COLOR.cyan }} aria-hidden="true" />
              Ümumi gəlir
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded-full" style={{ background: COLOR.orange }} aria-hidden="true" />
              Zallara öhdəlik
            </span>
          </div>
          <div className="mt-2 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={days} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} accessibilityLayer>
                <defs>
                  <linearGradient id="net-income" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor={COLOR.cyan} stopOpacity={0.18} />
                    <stop offset="100%" stopColor={COLOR.cyan} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="var(--border)" />
                <XAxis dataKey="day" tickLine={false} axisLine={false} minTickGap={36} tickMargin={8} fontSize={12} stroke="var(--muted-foreground)" />
                <YAxis tickLine={false} axisLine={false} width={64} tickFormatter={formatManat} fontSize={12} stroke="var(--muted-foreground)" />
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
                <Area dataKey="income" name="Ümumi gəlir" type="monotone" stroke={COLOR.cyan} strokeWidth={2} fill="url(#net-income)" isAnimationActive={false} activeDot={{ r: 4 }} />
                <Line dataKey="obligation" name="Zallara öhdəlik" type="monotone" stroke={COLOR.orange} strokeWidth={2} dot={false} isAnimationActive={false} activeDot={{ r: 4 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </>
      ) : null}
    </section>
  )
}
