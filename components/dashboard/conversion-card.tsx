'use client'

import type { CSSProperties, ReactNode } from 'react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { COLOR, formatCount } from './format'

export interface ConversionStep {
  label: string
  value: number | null | undefined
  change: ReactNode
}

/** The conversion rate with its two steps, and both per day: everyone who registered, and those who paid. */
export function ConversionCard({
  rate,
  change,
  steps,
  labels,
  registered,
  paid,
}: {
  rate: number | null | undefined
  change: ReactNode
  steps: ConversionStep[]
  /** Name of each day */
  labels: string[]
  registered: number[]
  paid: number[]
}) {
  const days = registered.map((value, i) => ({ day: labels[i], registered: value, paid: paid[i] ?? 0 }))

  return (
    <section
      aria-label="Konversiya"
      style={{ '--metric': COLOR.cyan } as CSSProperties}
      className="grid gap-6 rounded-2xl border border-border bg-card p-5 lg:grid-cols-[300px_1fr] lg:gap-10 lg:p-6"
    >
      <div>
        <h3
          title="Seçilmiş dövrdə qeydiyyatdan keçənlərdən həmin dövrdə ödəniş edənlərin payı. Dəyişiklik faiz bəndi ilə göstərilir."
          className="text-sm text-muted-foreground"
        >
          Konversiya
        </h3>
        <div className="mt-1 flex items-center gap-3">
          <p className="text-3xl font-semibold tracking-tight text-[#14234b] dark:text-white">
            {rate == null ? '—' : `${rate.toFixed(1)}%`}
          </p>
          {rate == null ? null : change}
        </div>
        <dl className="mt-5 divide-y divide-border border-t border-border text-sm">
          {steps.map((step) => (
            <div key={step.label} className="grid grid-cols-[1fr_auto_auto] items-center gap-4 py-2.5">
              <dt className="text-muted-foreground">{step.label}</dt>
              <dd className="font-medium text-foreground tabular-nums">{formatCount(step.value)}</dd>
              <dd className="flex min-w-16 justify-end">{step.change}</dd>
            </div>
          ))}
        </dl>
      </div>

      {days.length > 1 ? (
        <div className="h-56 min-w-0 self-end">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={days} margin={{ top: 8, right: 0, left: 0, bottom: 0 }} accessibilityLayer>
              <CartesianGrid stroke="var(--border)" />
              <XAxis
                dataKey="day"
                tickLine={false}
                axisLine={false}
                minTickGap={40}
                tickMargin={8}
                fontSize={12}
                stroke="var(--muted-foreground)"
              />
              <YAxis hide allowDecimals={false} />
              <Tooltip
                cursor={{ stroke: 'var(--muted-foreground)', strokeDasharray: '3 3' }}
                content={({ active, payload, label }) =>
                  active && payload?.length ? (
                    <div className="rounded-lg border border-border bg-card px-3 py-2 text-xs shadow-md">
                      <p className="mb-1 text-muted-foreground">{label}</p>
                      {payload.map((item) => (
                        <p key={String(item.dataKey)} className="flex items-center justify-between gap-5">
                          <span className="flex items-center gap-1.5 text-muted-foreground">
                            <span className="size-2 rounded-[2px]" style={{ background: COLOR.cyan, opacity: item.dataKey === 'paid' ? 1 : 0.3 }} />
                            {item.name}
                          </span>
                          <span className="font-medium text-foreground tabular-nums">{formatCount(Number(item.value))}</span>
                        </p>
                      ))}
                    </div>
                  ) : null
                }
              />
              {/* Everyone who registered behind, the ones who paid in front: the gap is who has not paid yet. */}
              <Area dataKey="registered" name="Qeydiyyat" type="linear" stroke="none" fill={COLOR.cyan} fillOpacity={0.2} isAnimationActive={false} activeDot={false} />
              <Area dataKey="paid" name="Ödəniş edən" type="linear" stroke="none" fill={COLOR.cyan} fillOpacity={0.9} isAnimationActive={false} activeDot={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      ) : null}
    </section>
  )
}
