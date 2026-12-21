'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Loader2, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { useT } from '@/lib/i18n'
import { formatMoney } from '@/components/dashboard/format'
import { STATUS_DOT, StatusBadge } from '@/components/ui/status-badge'
import {
  BTN_SOFT,
  CARD,
  CARD_TITLE,
  CopyButton,
  DetailSkeleton,
  PhoneField,
  ReadField,
  formatDateTime,
} from '@/components/bol-ode/bol-ode-detail'
import {
  abbTone,
  errorMessage,
  refreshCooldownSeconds,
  useAbbBnplQuery,
  useRefreshAbbBnplMutation,
  type AbbBnplHistoryEntry,
} from '@/modules/abb-bnpl'

const BACK = '/odenisler/abb-bol-ode'

const copyable = (value: string | null) =>
  value ? (
    <span className="inline-flex items-center gap-1 break-all font-mono text-[13px]">
      {value}
      <CopyButton value={value} />
    </span>
  ) : null

export function AbbBnplDetailPage({ reference }: { reference: string }) {
  const t = useT().abbBnpl
  const query = useAbbBnplQuery(reference)
  const refresh = useRefreshAbbBnplMutation(reference)
  const detail = query.data
  const [cooldown, setCooldown] = useState(0)

  // The server says how long a refresh is still blocked; a 429 resets it below.
  useEffect(() => {
    if (detail) setCooldown(detail.refreshAvailableInSeconds ?? 0)
  }, [detail])
  useEffect(() => {
    if (cooldown <= 0) return
    const id = setTimeout(() => setCooldown((s) => s - 1), 1000)
    return () => clearTimeout(id)
  }, [cooldown])

  async function onRefresh() {
    try {
      await refresh.mutateAsync()
      toast.success(t.refreshed)
    } catch (error) {
      const wait = refreshCooldownSeconds(error)
      if (wait != null) setCooldown(wait)
      else toast.error(errorMessage(error) ?? t.refreshFailed) // 502: keep the data on screen
    }
  }

  if (query.isLoading) return <DetailSkeleton />
  if (query.isError || !detail) {
    return (
      <div className="space-y-3">
        <Link href={BACK} className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#007A85] hover:underline">
          <ArrowLeft className="size-4" /> {t.backToList}
        </Link>
        <p className="text-sm text-[#C62A2F]">{t.detailError}</p>
      </div>
    )
  }

  const sourceLabel = (e: AbbBnplHistoryEntry) =>
    e.source === 'ADMIN' && e.actorName ? e.actorName : t.source[e.source] ?? e.source
  const statusText = (s: string | null) => (s ? (t.status as Record<string, string>)[s] ?? s : '—')
  const months = (n: number | null) => (n == null ? '—' : `${n} ${t.months}`)
  const money = (n: number | null) => (n == null ? '—' : `${formatMoney(n)} ${detail.currency}`)

  return (
    <div className="space-y-5">
      <Link
        href={BACK}
        className="inline-flex items-center gap-1.5 rounded-md text-[13px] font-medium text-[#007A85] transition-colors hover:text-[#14234B] focus-visible:outline-2 focus-visible:outline-[#00B4CC]"
      >
        <ArrowLeft className="size-4" /> {t.backToList}
      </Link>

      <section className={`${CARD} flex flex-wrap items-center justify-between gap-4`}>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <h1 className="font-mono text-[20px] font-semibold leading-tight tracking-tight text-[#14234B]">{detail.reference}</h1>
          <StatusBadge tone={abbTone(detail.abbStatus)}>{statusText(detail.abbStatus)}</StatusBadge>
          {detail.partialReverseCount > 0 ? (
            <span className="text-[12.5px] text-[#476C8C]">{t.partialReversed}</span>
          ) : null}
        </div>
        <span className="text-[12.5px] text-[#14234B] tabular-nums">{formatDateTime(detail.createdAt)}</span>
      </section>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="space-y-5">
          <section className={CARD}>
            <h2 className={CARD_TITLE}>{t.cardApplication}</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <ReadField label={t.colReference} value={copyable(detail.reference)} />
              <ReadField label={t.colOrder} value={copyable(detail.abbOrderId)} />
              <ReadField label={t.colDate} value={formatDateTime(detail.createdAt)} />
              <ReadField
                label={t.packageName}
                value={detail.packageName ? `${detail.packageName}${detail.planDurationMonths ? ` · ${detail.planDurationMonths} ${t.months}` : ''}` : null}
              />
              <ReadField label={t.term} value={months(detail.term)} />
              <ReadField label={t.amount} value={<span className="tabular-nums">{money(detail.amount)}</span>} />
              {detail.coinsUsed != null && detail.coinsUsed > 0 ? (
                <ReadField label={t.coinsUsed} value={<span className="tabular-nums">{detail.coinsUsed}</span>} />
              ) : null}
            </div>
          </section>

          <section className={CARD}>
            <h2 className={CARD_TITLE}>{t.cardPayment}</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <ReadField label={t.paymentMethod} value={t.paymentMethodValue} />
              <ReadField label={t.bankSettledAt} value={formatDateTime(detail.bankSettledAt)} />
            </div>
          </section>

          <section className={CARD}>
            <h2 className={CARD_TITLE}>{t.cardCustomer}</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <ReadField label={t.customerName} value={detail.customerName} />
              <PhoneField label={t.customerPhone} value={detail.customerPhone} />
            </div>
            {detail.customerId != null ? (
              <Link
                href={`/customers/${detail.customerId}`}
                className="mt-4 inline-block text-[13px] font-medium text-[#007A85] hover:underline"
              >
                {t.openProfile}
              </Link>
            ) : null}
          </section>

          <section className={CARD}>
            <h2 className={CARD_TITLE}>{t.cardReversal}</h2>
            <div className="grid gap-4 sm:grid-cols-3">
              <ReadField label={t.reverseCount} value={String(detail.partialReverseCount)} />
              <ReadField label={t.reversedAmount} value={money(detail.reversedAmount)} />
              <ReadField label={t.reversableAmount} value={money(detail.reversableAmount)} />
            </div>
          </section>
        </div>

        <aside className={`${CARD} space-y-4 lg:sticky lg:top-4`}>
          <h2 className={CARD_TITLE}>{t.cardAbbStatus}</h2>
          <StatusBadge tone={abbTone(detail.abbStatus)}>{statusText(detail.abbStatus)}</StatusBadge>
          <div className="grid gap-4">
            <ReadField label={t.paymentStatus} value={detail.paymentStatus} />
            <ReadField label={t.statusMessage} value={detail.statusMessage} />
            <ReadField label={t.lastUpdated} value={formatDateTime(detail.lastStatusUpdatedAt)} />
            <ReadField label={t.lastSource} value={detail.lastStatusSource ? t.source[detail.lastStatusSource] : null} />
          </div>
          <button
            type="button"
            onClick={() => void onRefresh()}
            disabled={refresh.isPending || cooldown > 0}
            className={BTN_SOFT}
          >
            {refresh.isPending ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
            {refresh.isPending ? t.refreshing : t.refresh}
          </button>
          {cooldown > 0 ? (
            <p className="text-[12.5px] text-[#476C8C] tabular-nums" aria-live="polite">
              {t.refreshWait.replace('{n}', String(cooldown))}
            </p>
          ) : null}
        </aside>
      </div>

      <section className={CARD}>
        <h2 className={CARD_TITLE}>{t.cardHistory}</h2>
        {detail.history.length === 0 ? (
          <p className="text-sm text-[#476C8C]">{t.historyEmpty}</p>
        ) : (
          <ol className="relative ml-1.5 border-l border-[rgb(1_23_41/0.12)]">
            {/* API order is oldest first. */}
            {detail.history.map((e) => {
              const changed = e.fromAbbStatus !== e.toAbbStatus
              const dot = STATUS_DOT[abbTone(e.toAbbStatus)]
              return (
                <li key={e.id} className="relative -mt-px pb-5 pl-5 last:pb-0">
                  <span className={`absolute -left-[5px] top-1.5 size-2.5 rounded-full ring-4 ring-white ${dot}`} />
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13.5px] text-[#14234B]">
                    <span className="font-semibold">
                      {t.action[e.actionType] ?? e.actionType}
                      {e.amount != null && (e.actionType === 'PARTIAL_REVERSE' || e.actionType === 'FULL_REVERSE')
                        ? ` · ${money(e.amount)}`
                        : ''}
                    </span>
                    {e.toAbbStatus && changed ? (
                      <span className="inline-flex items-center gap-1.5 text-[12.5px] text-[#476C8C]">
                        {e.fromAbbStatus ? (
                          <StatusBadge tone={abbTone(e.fromAbbStatus)}>{statusText(e.fromAbbStatus)}</StatusBadge>
                        ) : (
                          '—'
                        )}
                        →
                        <StatusBadge tone={abbTone(e.toAbbStatus)}>{statusText(e.toAbbStatus)}</StatusBadge>
                      </span>
                    ) : e.actionType === 'MANUAL_REFRESH' ? (
                      <span className="text-[12.5px] text-[#8A9BAA]">({t.noChange})</span>
                    ) : null}
                    <span className="text-[12.5px] text-[#476C8C]">{sourceLabel(e)}</span>
                    <span className="text-[12px] text-[#8A9BAA]">{formatDateTime(e.createdAt)}</span>
                  </div>
                  {e.message ? <p className="mt-0.5 text-[13px] text-[#476C8C]">{e.message}</p> : null}
                </li>
              )
            })}
          </ol>
        )}
      </section>
    </div>
  )
}
