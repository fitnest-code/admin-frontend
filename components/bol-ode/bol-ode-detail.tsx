'use client'

import { useEffect, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { useT } from '@/lib/i18n'
import {
  BOL_ODE_STATUSES,
  useAssignBolOdeSubscriptionMutation,
  useBolOdeAdminsQuery,
  useBolOdeHistoryQuery,
  useBolOdeQuery,
  useReopenBolOdeMutation,
  useUpdateBolOdeMutation,
  type BolOdeStatus,
} from '@/modules/bol-ode'
import { BolOdeAssignModal } from './bol-ode-assign-modal'

const STATUS_STYLES: Record<BolOdeStatus, string> = {
  NEW: 'bg-[#E9EDFB] text-[#19244A]',
  PENDING: 'bg-[#FEF3E2] text-[#93540A]',
  IN_REVIEW: 'bg-[#F1EAFD] text-[#5B21B6]',
  APPROVED: 'bg-[#E9EDFB] text-[#19244A]',
  DECLINED: 'bg-[#FDECEA] text-[#B42318]',
  CANCELLED: 'bg-[#EEF0F2] text-[#5F646D]',
}

const CARD = 'rounded-2xl border border-[#E6E8EC] bg-white p-7'
const CARD_TITLE = 'mb-4 text-lg font-bold text-[#19244A]'
const FIELD_LABEL = 'mb-2 block font-semibold text-[#8A8F98]'
const CONTROL =
  'w-full rounded-xl border border-[#DFE2E6] bg-white px-4 text-base text-[#111827] outline-none focus:border-[#3F939B] disabled:bg-[#F2F4F7] disabled:text-[#98A2B3]'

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

function formatDateTime(value: string | null | undefined) {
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

function ReadField({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <div className="text-sm font-semibold text-[#8A8F98]">{label}</div>
      <div className="mt-0.5 text-base font-medium text-[#111827]">{value || '—'}</div>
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
  const [assignedAdminUserId, setAssignedAdminUserId] = useState('')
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
    setAssignedAdminUserId(
      detail.assignedAdminUserId != null ? String(detail.assignedAdminUserId) : '',
    )
    setDeclineReason(detail.declineReason ?? '')
    setDeclineVisible(detail.declineReasonVisibleToCustomer !== false)
    setInternalNote(detail.internalNote ?? '')
  }, [detail])

  // Default the responsible admin to the signed-in admin when none is set yet.
  const meId = adminsQuery.data?.meId
  useEffect(() => {
    if (detail && detail.assignedAdminUserId == null && meId != null) {
      setAssignedAdminUserId((cur) => cur || String(meId))
    }
  }, [detail, meId])

  if (detailQuery.isLoading) {
    return <p className="text-sm text-[#667085]">{t.detailLoading}</p>
  }
  if (detailQuery.isError || !detail) {
    return (
      <div className="space-y-3">
        <Link href="/odenisler/birbank-bol-ode" className="text-sm font-semibold text-[#3F939B]">
          ← {t.backToList}
        </Link>
        <p className="text-sm text-[#B42318]">{t.detailError}</p>
      </div>
    )
  }

  const declineEnabled = status === 'DECLINED' || status === 'CANCELLED'
  // Any saved status past NEW locks the form; "Redaktə et" (reopen) unlocks it until the next save.
  const lastAction = (historyQuery.data ?? []).findLast((e) =>
    ['REOPENED', 'AUTO_REVIEW_ON_REOPEN', 'STATUS_CHANGED', 'ADMIN_CANCEL', 'ADMIN_UPDATE'].includes(e.actionType ?? ''),
  )?.actionType
  const locked =
    detail.status !== 'NEW' && lastAction !== 'REOPENED' && lastAction !== 'AUTO_REVIEW_ON_REOPEN'
  const cancelling = status === 'CANCELLED'
  const dirty =
    status !== detail.status ||
    assignedAdminUserId !== String(detail.assignedAdminUserId ?? '') ||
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
        assignedAdminUserId: assignedAdminUserId.trim()
          ? Number(assignedAdminUserId.trim())
          : undefined,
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

  return (
    <div className="-m-4 min-h-full space-y-6 bg-[#F7F8F9] p-4 md:-m-6 md:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/odenisler/birbank-bol-ode" className="text-sm font-semibold text-[#3F939B]">
            ← {t.backToList}
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="text-[28px] font-bold leading-tight text-[#19244A]">{detail.displayId}</h1>
            <span
              className={`inline-flex rounded-full px-3 py-1 text-sm font-bold ${STATUS_STYLES[detail.status]}`}
            >
              {statusLabel(t, detail.status)}
            </span>
          </div>
          <p className="mt-1 text-base text-[#8A8F98]">{formatDateTime(detail.createdAt)}</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(320px,520px)]">
        <div className="space-y-6">
          <section className={CARD}>
            <h2 className={CARD_TITLE}>{t.customerData}</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <ReadField label={t.fin} value={detail.finCode} />
              <ReadField label={t.birthDate} value={detail.birthDate} />
              <ReadField label={t.extraPhone1} value={detail.extraPhone1} />
              <ReadField label={t.extraPhone2} value={detail.extraPhone2} />
            </div>
          </section>

          <section className={CARD}>
            <h2 className={CARD_TITLE}>{t.systemData}</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <ReadField label={t.packageName} value={detail.packageName} />
              <ReadField
                label={t.duration}
                value={
                  detail.durationMonths != null
                    ? `${detail.durationMonths} ${t.months}`
                    : null
                }
              />
              <ReadField
                label={t.amount}
                value={
                  detail.finalAmount != null ? `${detail.finalAmount} ₼` : null
                }
              />
              <ReadField
                label={t.contactPhone}
                value={
                  detail.contactPhone ? (
                    <a className="text-[#3F939B]" href={`tel:${detail.contactPhone}`}>
                      {detail.contactPhone}
                    </a>
                  ) : null
                }
              />
              <ReadField label={t.paymentReference} value={detail.paymentReference} />
            </div>
          </section>

          <section className={CARD}>
            <h2 className={CARD_TITLE}>{t.history}</h2>
            {historyQuery.isLoading ? (
              <p className="text-sm text-[#667085]">...</p>
            ) : (historyQuery.data?.length ?? 0) === 0 ? (
              <p className="text-sm text-[#667085]">{t.historyEmpty}</p>
            ) : (
              <ol className="space-y-3">
                {(historyQuery.data ?? []).map((event) => {
                  const actor =
                    event.actorType === 'ADMIN'
                      ? t.actorAdmin
                      : event.actorType === 'USER'
                        ? t.actorCustomer
                        : t.actorSystem
                  return (
                    <li key={event.id}>
                      <div className="text-base text-[#374151]">
                        {actor}
                        {event.actorType === 'ADMIN' && event.actorUserId != null
                          ? ` (${adminName(event.actorUserId)})`
                          : ''}
                        {event.message ? ` — ${event.message}` : ''}
                        <span className="text-[#A8ADB5]">
                          {' · '}
                          {formatDateTime(event.createdAt)}
                          {event.fromStatus || event.toStatus
                            ? ` · ${event.fromStatus ? statusLabel(t, event.fromStatus) : '—'} → ${event.toStatus ? statusLabel(t, event.toStatus) : '—'}`
                            : ''}
                        </span>
                      </div>
                      {event.reason ? (
                        <div className="mt-1 text-xs text-[#475467]">
                          {t.reason}: {event.reason}
                        </div>
                      ) : null}
                      {event.declineReason ? (
                        <div className="mt-1 text-xs text-[#B42318]">{event.declineReason}</div>
                      ) : null}
                    </li>
                  )
                })}
              </ol>
            )}
          </section>
        </div>

        <aside className={`h-fit space-y-5 ${CARD}`}>
          <h2 className="text-lg font-bold text-[#19244A]">{t.manage}</h2>

          <label className="block text-sm">
            <span className={FIELD_LABEL}>{t.status}</span>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as BolOdeStatus)}
              disabled={locked}
              className={`h-12 ${CONTROL}`}
            >
              {BOL_ODE_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {statusLabel(t, s)}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-sm">
            <span className={FIELD_LABEL}>{t.assignedAdmin}</span>
            <select
              value={assignedAdminUserId}
              onChange={(e) => setAssignedAdminUserId(e.target.value)}
              disabled={locked}
              className={`h-12 ${CONTROL}`}
            >
              <option value="">—</option>
              {(adminsQuery.data?.admins ?? []).map((a) => (
                <option key={a.id} value={String(a.id)}>
                  {a.fullName ?? `#${a.id}`}
                  {a.id === meId ? ` (${t.you})` : ''}
                </option>
              ))}
            </select>
            <span className="mt-2 block text-[13px] text-[#8A8F98]">{t.assignedAdminHint}</span>
          </label>

          {declineEnabled ? (
            <>
              <label className="block text-sm">
                <span className={FIELD_LABEL}>{cancelling ? t.cancelReason : t.declineReason}</span>
                <textarea
                  value={declineReason}
                  onChange={(e) => setDeclineReason(e.target.value)}
                  disabled={locked}
                  rows={4}
                  className={`py-3 ${CONTROL}`}
                />
              </label>

              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={declineVisible}
                  disabled={locked}
                  onChange={(e) => setDeclineVisible(e.target.checked)}
                  className="accent-[#3F939B]"
                />
                {t.declineVisible}
              </label>
            </>
          ) : null}

          <label className="block text-sm">
            <span className={FIELD_LABEL}>{t.internalNote}</span>
            <textarea
              value={internalNote}
              onChange={(e) => setInternalNote(e.target.value)}
              disabled={locked}
              rows={3}
              placeholder="—"
              className={`py-3 ${CONTROL}`}
            />
          </label>

          {formError ? <p className="text-sm text-[#B42318]">{formError}</p> : null}
          {savedFlash ? <p className="text-sm text-[#166728]">{t.saved}</p> : null}

          <div className="border-t border-dashed border-[#DFE2E6] pt-5">
            <button
              type="button"
              onClick={() => setAssignOpen(true)}
              disabled={!canAssign || assignMutation.isPending || updateMutation.isPending}
              className="h-14 w-full rounded-xl border border-[#D5EEF0] bg-[#F2FBFC] text-base font-bold text-[#3F939B] disabled:border-[#DFE2E6] disabled:bg-white disabled:text-[#98A2B3]"
            >
              + {t.assign}
            </button>
            <p className="mt-3 text-[13px] text-[#8A8F98]">
              {isAssigned
                ? t.assignDone
                : canAssign
                  ? t.assignHint
                      .replace('{pkg}', detail.packageName ?? '—')
                      .replace('{n}', String(detail.durationMonths ?? '—'))
                  : t.assignOnlyApproved}
            </p>
          </div>

          {locked ? (
            detail.status === 'DECLINED' ? (
              <p className="text-sm text-[#8A8F98]">{t.declinedFinal}</p>
            ) : reopenOpen ? (
              <div className="space-y-2 rounded-lg border border-[#FEC84B] bg-[#FFFAEB] p-3">
                <p className="text-xs text-[#93370D]">{t.reopenWarning}</p>
                {isAssigned ? (
                  <p className="text-sm font-bold text-[#B42318]">{t.reopenActiveSubscription}</p>
                ) : null}
                <textarea
                  value={reopenReason}
                  onChange={(e) => setReopenReason(e.target.value)}
                  placeholder={t.reopenReason}
                  rows={3}
                  className="w-full rounded-xl border border-[#DFE2E6] bg-white px-3 py-2 text-sm"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => void onReopen()}
                    disabled={!reopenReason.trim() || reopenMutation.isPending}
                    className="h-9 flex-1 rounded-lg bg-[#19244A] text-sm font-bold text-white disabled:opacity-50"
                  >
                    {t.reopenConfirm}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setReopenOpen(false)
                      setReopenReason('')
                    }}
                    className="h-9 flex-1 rounded-lg border border-[#D0D5DD] text-sm"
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
                className="h-14 w-full rounded-xl border border-[#19244A] text-base font-bold text-[#19244A]"
              >
                {t.edit}
              </button>
            )
          ) : (
            <button
              type="button"
              onClick={() => void onSave()}
              disabled={!dirty || (declineEnabled && !declineReason.trim()) || updateMutation.isPending}
              className="h-14 w-full rounded-xl bg-[#19244A] text-base font-bold text-white disabled:opacity-60"
            >
              {updateMutation.isPending ? t.saving : t.save}
            </button>
          )}
        </aside>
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
    </div>
  )
}
