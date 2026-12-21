'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { ArrowLeft, Check, ChevronDown, Clock, Copy, Lock, Plus, X } from 'lucide-react'
import { useT } from '@/lib/i18n'
import {
  BOL_ODE_STATUSES,
  BOL_ODE_WAITING_STATUSES,
  useAssignBolOdeSubscriptionMutation,
  useBolOdeAdminsQuery,
  useBolOdeHistoryQuery,
  useBolOdeQuery,
  useReopenBolOdeMutation,
  useUpdateBolOdeMutation,
  type BolOdeStatus,
} from '@/modules/bol-ode'
import { BolOdeAssignModal } from './bol-ode-assign-modal'
import { BOL_ODE_STATUS_TONE } from './bol-ode-list'
import { PlanFace, planTier } from '@/components/subscriptions/plan-face'
import { formatMoney } from '@/components/dashboard/format'
import { STATUS_DOT, StatusBadge } from '@/components/ui/status-badge'

/** USER_CANCEL: rows written before the customer had to give a reason. */
const CUSTOMER_CANCEL = ['CUSTOMER_CANCEL', 'USER_CANCEL']

export const CARD = 'rounded-xl border border-[rgb(1_23_41/0.09)] bg-white p-5'
export const CARD_TITLE = 'mb-4 text-[15px] font-semibold text-[#14234B]'
export const FIELD_LABEL = 'mb-1.5 block text-[12.5px] font-medium text-[#476C8C]'
const CONTROL =
  'w-full rounded-lg border border-[rgb(1_23_41/0.12)] bg-white px-3 text-[13px] text-[#14234B] outline-none transition-[border-color,box-shadow] hover:border-[rgb(1_23_41/0.22)] focus-visible:border-[#00B4CC] focus-visible:shadow-[0_0_0_3px_rgb(0_180_204/0.12)] disabled:bg-[#F4F8FA] disabled:text-[#8A9BAA] disabled:hover:border-[rgb(1_23_41/0.12)]'
const BTN =
  'inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg px-4 text-[13px] font-semibold transition-[background-color,border-color,transform] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00B4CC] disabled:cursor-not-allowed disabled:opacity-45'
export const BTN_PRIMARY = `${BTN} bg-[#14234B] text-white hover:bg-[#1d3166]`
export const BTN_OUTLINE = `${BTN} border border-[rgb(1_23_41/0.14)] bg-white text-[#14234B] hover:bg-[#F4F8FA]`
export const BTN_SOFT = `${BTN} border border-[#BFE9EF] bg-[#F0FBFD] text-[#007A85] hover:bg-[#E2F6F9]`

function statusLabel(t: ReturnType<typeof useT>['bolOde'], status: BolOdeStatus) {
  switch (status) {
    case 'NEW':
      return t.statusNew
    case 'PENDING':
      return t.statusPending
    case 'IN_REVIEW':
      return t.statusInReview
    case 'APPROVED':
      return t.statusApproved
    case 'DECLINED':
      return t.statusDeclined
    case 'CANCELLED':
      return t.statusCancelled
    default:
      return status
  }
}

export function formatDateTime(value: string | null | undefined) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('az-AZ', {
    timeZone: 'Asia/Baku',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

function waitLabel(seconds: number | null | undefined, template: string) {
  if (seconds == null || seconds <= 0) return null
  return template.replace('{n}', String(Math.max(1, Math.ceil(seconds / 60))))
}

export function ReadField({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="text-[12.5px] font-medium text-[#476C8C]">{label}</div>
      <div className="mt-0.5 break-words text-[14px] font-medium text-[#14234B]">{value || '—'}</div>
    </div>
  )
}

export function CopyButton({ value }: { value: string }) {
  const [done, setDone] = useState(false)
  return (
    <button
      type="button"
      aria-label={value}
      title={value}
      onClick={() => {
        void navigator.clipboard?.writeText(value)
        setDone(true)
        setTimeout(() => setDone(false), 1200)
      }}
      className="inline-flex size-6 items-center justify-center rounded-md text-[#476C8C] transition-colors hover:bg-[#F4F8FA] hover:text-[#14234B] focus-visible:outline-2 focus-visible:outline-[#00B4CC]"
    >
      {done ? <Check className="size-3.5 text-[#1E7A4E]" /> : <Copy className="size-3.5" />}
    </button>
  )
}

export function PhoneField({ label, value }: { label: string; value: string | null }) {
  return (
    <ReadField
      label={label}
      value={
        value ? (
          <span className="inline-flex items-center gap-1">
            <a className="hover:text-[#007A85] hover:underline" href={`tel:${value}`}>
              {value}
            </a>
            <CopyButton value={value} />
          </span>
        ) : null
      }
    />
  )
}

function ConsentChip({ label, ok }: { label: string; ok: boolean }) {
  return (
    <span
      className={`inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-[12px] font-medium ${
        ok ? 'bg-[#30A46C]/[0.13] text-[#1E7A4E]' : 'bg-[#E5484D]/[0.11] text-[#C62A2F]'
      }`}
    >
      {ok ? <Check className="size-3.5" /> : <X className="size-3.5" />}
      {label}
    </span>
  )
}

function StatusSelect({
  label,
  value,
  options,
  disabled,
  onChange,
  labelOf,
}: {
  label: string
  value: BolOdeStatus
  options: readonly BolOdeStatus[]
  disabled: boolean
  onChange: (s: BolOdeStatus) => void
  labelOf: (s: BolOdeStatus) => string
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const escape = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', escape)
    }
  }, [open])

  return (
    <div className="relative" ref={ref}>
      <span className={FIELD_LABEL}>{label}</span>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={label}
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        className="fn-select w-full justify-between"
      >
        <span className="inline-flex items-center gap-2">
          <span className={`size-2 rounded-full ${STATUS_DOT[BOL_ODE_STATUS_TONE[value]]}`} />
          {labelOf(value)}
        </span>
        <ChevronDown size={14} />
      </button>
      {open && (
        <div role="listbox" className="fn-menu w-full">
          {BOL_ODE_STATUSES.map((s) => {
            const allowed = options.includes(s)
            return (
              <button
                key={s}
                type="button"
                role="option"
                aria-selected={s === value}
                disabled={!allowed}
                onClick={() => {
                  onChange(s)
                  setOpen(false)
                }}
                className="fn-menu-item disabled:cursor-not-allowed disabled:opacity-45"
              >
                <span className={`size-2 rounded-full ${STATUS_DOT[BOL_ODE_STATUS_TONE[s]]}`} />
                {labelOf(s)}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

export function DetailSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true">
      <span className="fn-skeleton h-4 w-32" />
      <div className={`${CARD} space-y-3`}>
        <span className="fn-skeleton h-7 w-48" />
        <span className="fn-skeleton w-64" />
      </div>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="space-y-5">
          {[0, 1].map((i) => (
            <div key={i} className={`${CARD} space-y-4`}>
              <span className="fn-skeleton h-4 w-40" />
              <div className="grid gap-4 sm:grid-cols-2">
                {[0, 1, 2, 3].map((j) => (
                  <span key={j} className="fn-skeleton h-8" />
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className={`${CARD} space-y-4`}>
          <span className="fn-skeleton h-4 w-32" />
          <span className="fn-skeleton h-10" />
          <span className="fn-skeleton h-24" />
          <span className="fn-skeleton h-10" />
        </div>
      </div>
    </div>
  )
}

export function BolOdeDetailPage({ id }: { id: string }) {
  const t = useT().bolOde
  const detailQuery = useBolOdeQuery(id)
  const historyQuery = useBolOdeHistoryQuery(id)
  const updateMutation = useUpdateBolOdeMutation(id)
  const reopenMutation = useReopenBolOdeMutation(id)
  const assignMutation = useAssignBolOdeSubscriptionMutation(id)
  const adminsQuery = useBolOdeAdminsQuery()

  const detail = detailQuery.data
  const [status, setStatus] = useState<BolOdeStatus>('NEW')
  const [declineReason, setDeclineReason] = useState('')
  const [declineVisible, setDeclineVisible] = useState(true)
  const [internalNote, setInternalNote] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [savedFlash, setSavedFlash] = useState(false)
  const [reopenOpen, setReopenOpen] = useState(false)
  const [reopenReason, setReopenReason] = useState('')
  const [assigned, setAssigned] = useState(false)
  const [assignOpen, setAssignOpen] = useState(false)

  useEffect(() => {
    if (!detail) return
    setStatus(detail.status)
    setDeclineReason(detail.declineReason ?? '')
    setDeclineVisible(detail.declineReasonVisibleToCustomer !== false)
    setInternalNote(detail.internalNote ?? '')
  }, [detail])

  if (detailQuery.isLoading) return <DetailSkeleton />
  if (detailQuery.isError || !detail) {
    return (
      <div className="space-y-3">
        <Link href="/odenisler/birbank-bol-ode" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#007A85] hover:underline">
          <ArrowLeft className="size-4" /> {t.backToList}
        </Link>
        <p className="text-sm text-[#C62A2F]">{t.detailError}</p>
      </div>
    )
  }

  const declineEnabled = status === 'DECLINED' || status === 'CANCELLED'
  // Any saved status past NEW locks the form; "Redaktə et" (reopen) unlocks it until the next save.
  const lastAction = (historyQuery.data ?? []).findLast((e) =>
    [
      'REOPENED',
      'AUTO_REVIEW_ON_REOPEN',
      'STATUS_CHANGED',
      'ADMIN_CANCEL',
      'ADMIN_UPDATE',
      ...CUSTOMER_CANCEL,
    ].includes(e.actionType ?? ''),
  )?.actionType
  const locked =
    detail.status !== 'NEW' && lastAction !== 'REOPENED' && lastAction !== 'AUTO_REVIEW_ON_REOPEN'
  const cancelling = status === 'CANCELLED'
  const cancelledByCustomer =
    detail.status === 'CANCELLED' && CUSTOMER_CANCEL.includes(lastAction ?? '')
  // Same rule as the server: once approved, a reopened application can only return to APPROVED.
  const lastDecision = (historyQuery.data ?? []).findLast(
    (e) =>
      (e.actionType === 'REOPENED' && e.fromStatus === 'APPROVED') ||
      e.actionType === 'STATUS_CHANGED' ||
      e.actionType === 'ADMIN_CANCEL',
  )?.actionType
  const statusOptions =
    lastDecision === 'REOPENED'
      ? BOL_ODE_STATUSES.filter((s) => s === 'APPROVED' || s === detail.status)
      : BOL_ODE_STATUSES
  const dirty =
    status !== detail.status ||
    internalNote !== (detail.internalNote ?? '') ||
    (declineEnabled &&
      (declineReason !== (detail.declineReason ?? '') ||
        declineVisible !== (detail.declineReasonVisibleToCustomer !== false)))

  async function onSave(): Promise<boolean> {
    setFormError(null)
    setSavedFlash(false)
    if (declineEnabled && !declineReason.trim()) {
      setFormError(cancelling ? t.cancelReasonRequired : t.declineReasonRequired)
      return false
    }
    try {
      await updateMutation.mutateAsync({
        status,
        declineReason: declineEnabled ? declineReason.trim() : undefined,
        declineReasonVisibleToCustomer: declineEnabled ? declineVisible : undefined,
        internalNote: internalNote,
      })
      setSavedFlash(true)
      return true
    } catch {
      setFormError(t.saveError)
      return false
    }
  }

  // PO: only closed applications need a reopen reason.
  const reopenNeedsReason = detail.status !== 'PENDING' && detail.status !== 'IN_REVIEW'

  async function onReopen() {
    setFormError(null)
    try {
      await reopenMutation.mutateAsync(reopenReason.trim())
      setReopenOpen(false)
      setReopenReason('')
      setSavedFlash(false)
    } catch {
      setFormError(t.reopenError)
    }
  }

  async function onAssign(override: { packageId: number; optionId: number }) {
    setFormError(null)
    // The server assigns only to a saved APPROVED application, so save the selection first.
    if (!locked && dirty && !(await onSave())) return
    try {
      await assignMutation.mutateAsync(override)
      setAssigned(true)
    } catch {
      setFormError(t.assignError)
    } finally {
      setAssignOpen(false)
    }
  }

  // Server enforces APPROVED too; the button also needs the saved state to be APPROVED.
  // The latest assign/remove event wins, same rule as the server.
  const subscriptionAction = (historyQuery.data ?? []).findLast(
    (e) => e.actionType === 'SUBSCRIPTION_ASSIGNED' || e.actionType === 'SUBSCRIPTION_REMOVED',
  )?.actionType
  const isAssigned = subscriptionAction ? subscriptionAction === 'SUBSCRIPTION_ASSIGNED' : assigned
  const adminName = (id: number) =>
    adminsQuery.data?.admins.find((a) => a.id === id)?.fullName ?? `#${id}`
  const canAssign = status === 'APPROVED' && !isAssigned

  const wait = BOL_ODE_WAITING_STATUSES.includes(detail.status)
    ? waitLabel(detail.waitRemainingSeconds, t.minutesLeft)
    : null
  const history = historyQuery.data ?? []

  return (
    <div className="space-y-5">
      <Link
        href="/odenisler/birbank-bol-ode"
        className="inline-flex items-center gap-1.5 rounded-md text-[13px] font-medium text-[#007A85] transition-colors hover:text-[#14234B] focus-visible:outline-2 focus-visible:outline-[#00B4CC]"
      >
        <ArrowLeft className="size-4" /> {t.backToList}
      </Link>

      <section className={`${CARD} flex flex-wrap items-center justify-between gap-4`}>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <h1 className="text-[22px] font-semibold leading-tight tracking-tight text-[#14234B]">{detail.displayId}</h1>
          <StatusBadge tone={BOL_ODE_STATUS_TONE[detail.status]}>{statusLabel(t, detail.status)}</StatusBadge>
          {wait ? (
            <span className="inline-flex items-center gap-1 text-[12.5px] text-[#A15C00]">
              <Clock className="size-3.5" /> {wait}
            </span>
          ) : null}
        </div>
        <div className="space-y-0.5 text-right text-[12.5px] text-[#14234B] tabular-nums">
          <div>
            <span className="mr-2 text-[#8A9BAA]">{t.createdLabel}</span>
            {formatDateTime(detail.createdAt)}
          </div>
          {detail.updatedAt && formatDateTime(detail.updatedAt) !== formatDateTime(detail.createdAt) ? (
            <div>
              <span className="mr-2 text-[#8A9BAA]">{t.updatedLabel}</span>
              {formatDateTime(detail.updatedAt)}
            </div>
          ) : null}
        </div>
      </section>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="space-y-5">
          <section className={CARD}>
            <h2 className={CARD_TITLE}>{t.customerData}</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <ReadField label={t.fin} value={detail.finCode} />
              <ReadField label={t.birthDate} value={detail.birthDate} />
              <PhoneField label={t.contactPhone} value={detail.contactPhone} />
              <PhoneField label={t.extraPhone1} value={detail.extraPhone1} />
              <PhoneField label={t.extraPhone2} value={detail.extraPhone2} />
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[rgb(1_23_41/0.07)] pt-4">
              <span className="mr-1 text-[12.5px] font-medium text-[#476C8C]">{t.consents}</span>
              <ConsentChip label={t.consentBirbank} ok={detail.birbankConsentAccepted} />
              <ConsentChip label={t.consentMygov} ok={detail.mygovConsentAccepted} />
            </div>
          </section>

          <section className={CARD}>
            <h2 className={CARD_TITLE}>{t.systemData}</h2>
            {/* The plan as its membership card, beside what it costs. */}
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
              <div className="w-full max-w-[220px] shrink-0">
                <PlanFace tier={planTier(detail.packageName ?? '')} name={detail.packageName ?? '—'}>
                  {detail.durationMonths ? (
                    <span className="absolute top-3 left-3 rounded-md bg-white/85 px-2 py-0.5 text-xs font-semibold text-[#14234b] tabular-nums">
                      {detail.durationMonths} {t.months}
                    </span>
                  ) : null}
                </PlanFace>
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-3">
                <div>
                  <div className="text-[12.5px] font-medium text-[#476C8C]">{t.amount}</div>
                  <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2">
                    <span className="text-[28px] leading-none font-semibold text-[#14234B] tabular-nums">
                      {detail.finalAmount != null ? formatMoney(detail.finalAmount) : '—'}
                    </span>
                    {detail.finalAmount != null && detail.durationMonths ? (
                      <span className="text-[13px] text-[#476C8C] tabular-nums">
                        ≈ {formatMoney(detail.finalAmount / detail.durationMonths)} / {t.months}
                      </span>
                    ) : null}
                  </div>
                </div>
                <ReadField
                  label={t.paymentReference}
                  value={
                    detail.paymentReference ? (
                      <span className="inline-flex items-center gap-1 break-all">
                        {detail.paymentReference}
                        <CopyButton value={detail.paymentReference} />
                      </span>
                    ) : null
                  }
                />
              </div>
            </div>
          </section>
        </div>

        <aside className={`space-y-5 lg:sticky lg:top-4 ${CARD}`}>
          <h2 className="text-[15px] font-semibold text-[#14234B]">{t.manage}</h2>

          <StatusSelect
            label={t.status}
            value={status}
            options={statusOptions}
            disabled={locked}
            onChange={setStatus}
            labelOf={(s) => statusLabel(t, s)}
          />

          <ReadField
            label={t.assignedAdmin}
            value={detail.assignedAdminUserId != null ? adminName(detail.assignedAdminUserId) : '—'}
          />

          {declineEnabled ? (
            <div className="space-y-3 rounded-lg border border-[#E5484D]/25 bg-[#E5484D]/[0.04] p-3">
              <label className="block">
                <span className={FIELD_LABEL}>
                  {cancelledByCustomer ? t.customerCancelReason : cancelling ? t.cancelReason : t.declineReason}
                </span>
                <textarea
                  value={declineReason}
                  onChange={(e) => setDeclineReason(e.target.value)}
                  disabled={locked}
                  rows={3}
                  className={`min-h-20 resize-none py-2 ${CONTROL}`}
                />
              </label>
              {cancelledByCustomer ? null : (
                <label className="flex cursor-pointer items-center gap-2 text-[13px] text-[#14234B]">
                  <input
                    type="checkbox"
                    checked={declineVisible}
                    disabled={locked}
                    onChange={(e) => setDeclineVisible(e.target.checked)}
                    className="size-4 accent-[#14234B]"
                  />
                  {t.declineVisible}
                </label>
              )}
            </div>
          ) : null}

          <label className="block">
            <span className={FIELD_LABEL}>{t.internalNote}</span>
            <textarea
              value={internalNote}
              onChange={(e) => setInternalNote(e.target.value)}
              disabled={locked}
              rows={3}
              placeholder="—"
              className={`min-h-20 resize-none py-2 ${CONTROL}`}
            />
          </label>

          {formError ? (
            <p role="alert" className="text-[13px] text-[#C62A2F]">
              {formError}
            </p>
          ) : null}
          {savedFlash ? <p className="text-[13px] text-[#1E7A4E]">{t.saved}</p> : null}

          {locked ? (
            detail.status === 'DECLINED' ? (
              <p className="flex items-start gap-2 text-[13px] text-[#476C8C]">
                <Lock className="mt-0.5 size-3.5 shrink-0" />
                {t.declinedFinal}
              </p>
            ) : reopenOpen ? (
              <div className="space-y-2 rounded-lg border border-[#F5A524]/50 bg-[#FFFAEB] p-3">
                <p className="text-xs text-[#93370D]">{t.reopenWarning}</p>
                {isAssigned ? (
                  <p className="text-sm font-semibold text-[#C62A2F]">{t.reopenActiveSubscription}</p>
                ) : null}
                <textarea
                  value={reopenReason}
                  onChange={(e) => setReopenReason(e.target.value)}
                  placeholder={t.reopenReason}
                  aria-label={t.reopenReason}
                  rows={3}
                  className={`resize-none py-2 ${CONTROL}`}
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => void onReopen()}
                    disabled={!reopenReason.trim() || reopenMutation.isPending}
                    className={BTN_PRIMARY}
                  >
                    {t.reopenConfirm}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setReopenOpen(false)
                      setReopenReason('')
                    }}
                    className={BTN_OUTLINE}
                  >
                    {t.reopenCancel}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => (reopenNeedsReason ? setReopenOpen(true) : void onReopen())}
                disabled={reopenMutation.isPending}
                className={BTN_OUTLINE}
              >
                {t.edit}
              </button>
            )
          ) : (
            <button
              type="button"
              onClick={() => void onSave()}
              disabled={!dirty || (declineEnabled && !declineReason.trim()) || updateMutation.isPending}
              className={BTN_PRIMARY}
            >
              {updateMutation.isPending ? t.saving : t.save}
            </button>
          )}

          <div className="border-t border-dashed border-[rgb(1_23_41/0.14)] pt-4">
            <button
              type="button"
              onClick={() => setAssignOpen(true)}
              disabled={!canAssign || assignMutation.isPending || updateMutation.isPending}
              className={BTN_SOFT}
            >
              <Plus className="size-4" /> {t.assign}
            </button>
            <p className="mt-2.5 text-[12.5px] text-[#476C8C]">
              {isAssigned
                ? t.assignDone
                : canAssign
                  ? t.assignHint
                      .replace('{pkg}', detail.packageName ?? '—')
                      .replace('{n}', String(detail.durationMonths ?? '—'))
                  : t.assignOnlyApproved}
            </p>
          </div>
        </aside>
      </div>

      <section className={CARD}>
        <h2 className={CARD_TITLE}>{t.history}</h2>
        {historyQuery.isLoading ? (
          <div className="space-y-3">
            <span className="fn-skeleton h-4 w-2/3" />
            <span className="fn-skeleton h-4 w-1/2" />
          </div>
        ) : history.length === 0 ? (
          <p className="text-sm text-[#476C8C]">{t.historyEmpty}</p>
        ) : (
          <ol className="relative ml-1.5 border-l border-[rgb(1_23_41/0.12)]">
            {history.map((event) => {
              const actor =
                event.actorType === 'ADMIN'
                  ? t.actorAdmin
                  : event.actorType === 'USER'
                    ? t.actorCustomer
                    : t.actorSystem
              const dot = event.toStatus ? STATUS_DOT[BOL_ODE_STATUS_TONE[event.toStatus]] : STATUS_DOT.neutral
              return (
                <li key={event.id} className="relative -mt-px pb-5 pl-5 last:pb-0">
                  <span className={`absolute -left-[5px] top-1.5 size-2.5 rounded-full ring-4 ring-white ${dot}`} />
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13.5px] text-[#14234B]">
                    <span className="font-semibold">
                      {actor}
                      {event.actorType === 'ADMIN' && event.actorUserId != null
                        ? ` (${adminName(event.actorUserId)})`
                        : ''}
                    </span>
                    {event.fromStatus !== event.toStatus && event.toStatus ? (
                      <span className="inline-flex items-center gap-1.5 text-[12.5px] text-[#476C8C]">
                        {event.fromStatus ? statusLabel(t, event.fromStatus) : '—'} →
                        <StatusBadge tone={BOL_ODE_STATUS_TONE[event.toStatus]}>
                          {statusLabel(t, event.toStatus)}
                        </StatusBadge>
                      </span>
                    ) : null}
                    <span className="text-[12px] text-[#8A9BAA]">{formatDateTime(event.createdAt)}</span>
                  </div>
                  {event.message ? <p className="mt-0.5 text-[13px] text-[#476C8C]">{event.message}</p> : null}
                  {event.reason && !event.message?.includes(event.reason) ? (
                    <p className="mt-0.5 text-[12.5px] text-[#476C8C]">
                      {t.reason}: {event.reason}
                    </p>
                  ) : null}
                  {event.declineReason ? (
                    <p className="mt-0.5 text-[12.5px] text-[#C62A2F]">{event.declineReason}</p>
                  ) : null}
                </li>
              )
            })}
          </ol>
        )}
      </section>

      {assignOpen ? (
        <BolOdeAssignModal
          packageId={detail.packageId}
          optionId={detail.optionId}
          pending={assignMutation.isPending || updateMutation.isPending}
          onClose={() => setAssignOpen(false)}
          onConfirm={(override) => void onAssign(override)}
        />
      ) : null}
    </div>
  )
}
