'use client'

import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '@/lib/query/query-keys'
import { usePricingCampaigns } from '@/lib/query/use-pricing-campaigns'
import { fetchCampaignReport } from '@/modules/dashboard/api'
import type { LocalDateRangeParams } from '@/modules/dashboard/period'
import { formatCount, formatManat } from './format'

/** Dashboard report card filtered by pricing campaign code (e.g. yeni_il_2027). */
export function CampaignReportCard({ range }: { range: LocalDateRangeParams }) {
  const { data: campaigns = [], isLoading: campaignsLoading } = usePricingCampaigns()
  const [campaignCode, setCampaignCode] = useState('')

  useEffect(() => {
    if (campaignCode || campaigns.length === 0) return
    const active = campaigns.find((c) => c.status === 'ACTIVE') ?? campaigns[0]
    setCampaignCode(active.code)
  }, [campaigns, campaignCode])

  const reportQuery = useQuery({
    queryKey: queryKeys.dashboard.campaignReport(campaignCode, range.dateFrom, range.dateTo),
    queryFn: () => fetchCampaignReport(campaignCode, range),
    enabled: Boolean(campaignCode),
    staleTime: 60_000,
  })

  const report = reportQuery.data
  const periodLabel = report?.dateFrom && report?.dateTo
    ? `${report.dateFrom} – ${report.dateTo}`
    : 'Bütün dövr'

  return (
    <section className="rounded-2xl border border-border bg-card p-5 lg:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Kampaniya hesabatı</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Seçilmiş dövr üzrə kampaniya koduna görə uğurlu alışlar, endirim və ödənilən məbləğ.
          </p>
        </div>
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          Kampaniya
          <select
            value={campaignCode}
            onChange={(e) => setCampaignCode(e.target.value)}
            disabled={campaignsLoading || campaigns.length === 0}
            className="h-9 rounded-lg border border-border bg-background px-2.5 text-sm text-foreground outline-none focus-visible:border-[#00B4CC] disabled:opacity-60"
          >
            {campaigns.length === 0 ? (
              <option value="">{campaignsLoading ? 'Yüklənir…' : 'Kampaniya yoxdur'}</option>
            ) : (
              campaigns.map((c) => (
                <option key={c.id} value={c.code}>
                  {c.code} ({c.status})
                </option>
              ))
            )}
          </select>
        </label>
      </div>

      {!campaignCode ? (
        <p className="mt-4 text-sm text-muted-foreground">Kampaniya seçildikdə hesabat göstəriləcək.</p>
      ) : reportQuery.isError ? (
        <p className="mt-4 text-sm text-destructive">Kampaniya hesabatı yüklənmədi.</p>
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <p className="text-xs text-muted-foreground">Uğurlu alışlar</p>
            <p className="mt-1 text-xl font-semibold tabular-nums text-foreground">
              {report ? formatCount(Number(report.purchaseCount) || 0) : '…'}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Ümumi endirim</p>
            <p className="mt-1 text-xl font-semibold tabular-nums text-foreground">
              {report ? formatManat(Number(report.totalDiscountAmount) || 0) : '…'}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Ödənilən məbləğ</p>
            <p className="mt-1 text-xl font-semibold tabular-nums text-foreground">
              {report ? formatManat(Number(report.totalPaidAmount) || 0) : '…'}
            </p>
          </div>
        </div>
      )}
      <p className="mt-3 text-xs text-muted-foreground">{periodLabel}</p>
    </section>
  )
}
