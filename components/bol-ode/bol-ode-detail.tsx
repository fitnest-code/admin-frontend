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

const STATUS_STYLES: Record<BolOdeStatus, string> = {
  NEW: 'bg-[#155EEF] text-white',
  PENDING: 'bg-[#EC972F] text-white',
  IN_REVIEW: 'bg-[#7C3AED] text-white',
  APPROVED: 'bg-[#166728] text-white',
  DECLINED: 'bg-[#B42318] text-white',
  CANCELLED: 'bg-[#94979C] text-white',
}

const CLOSED: BolOdeStatus[] = ['APPROVED', 'DECLINED', 'CANCELLED']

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
      <div className="text-xs font-medium uppercase tracking-wide text-[#667085]">{label}</div>
      <div className="mt-1 text-sm text-[#101828]">{value || '—'}</div>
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
  // Locked after a successful save of a closed status; "Redaktə et" → reopen panel.
  const [locked, setLocked] = useState(false)
  const [reopenOpen, setReopenOpen] = useState(false)
  const [reopenReason, setReopenReason] = useState('')
  const [assigned, setAssigned] = useState(false)

  useEffect(() => {
    if (!detail) return
    setStatus(detail.status)
    setAssignedAdminUserId(
      detail.assignedAdminUserId != null ? String(detail.assignedAdminUserId) : '',
    )
    setDeclineReason(detail.declineReason ?? '')
    setDeclineVisible(detail.declineReasonVisibleToCustomer !== false)
    setInternalNote(detail.internalNote ?? '')
    setLocked(CLOSED.includes(detail.status))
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
        <Link href="/odenisler/birbank-bol-ode" className="text-sm text-[#155EEF]">
          ← {t.backToList}
        </Link>
        <p className="text-sm text-[#B42318]">{t.detailError}</p>
      </div>
    )
  }

  const declineEnabled = status === 'DECLINED' || status === 'CANCELLED'

  async function onSave() {
    setFormError(null)
    setSavedFlash(false)
    if (declineEnabled && !declineReason.trim()) {
      setFormError(t.declineReasonRequired)
      return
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
      if (CLOSED.includes(status)) setLocked(true)
    } catch {
      setFormError(t.saveError)
    }
  }

  async function onReopen() {
    setFormError(null)
    try {
      await reopenMutation.mutateAsync(reopenReason.trim())
      setReopenOpen(false)
      setReopenReason('')
      setLocked(false)
    } catch {
      setFormError(t.reopenError)
    }
  }

  async function onAssign() {
    setFormError(null)
    try {
      await assignMutation.mutateAsync(undefined)
      setAssigned(true)
    } catch {
      setFormError(t.assignError)
    }
  }

  // Server enforces APPROVED too; the button also needs the saved state to be APPROVED.
  const isAssigned =
    assigned || (historyQuery.data ?? []).some((e) => e.actionType === 'SUBSCRIPTION_ASSIGNED')
  const canAssign = status === 'APPROVED' && detail.status === 'APPROVED' && !isAssigned

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/odenisler/birbank-bol-ode" className="text-sm text-[#155EEF]">
            ← {t.backToList}
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="text-xl font-bold text-[#1e2430]">{detail.displayId}</h1>
            <span
              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLES[detail.status]}`}
            >
              {statusLabel(t, detail.status)}
            </span>
          </div>
          <p className="mt-1 text-sm text-[#667085]">{formatDateTime(detail.createdAt)}</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <section className="rounded-xl border border-[#EAECF0] bg-white p-5">
            <h2 className="mb-4 text-sm font-semibold text-[#101828]">{t.customerData}</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <ReadField label={t.fin} value={detail.finCode} />
              <ReadField label={t.birthDate} value={detail.birthDate} />
              <ReadField label={t.extraPhone1} value={detail.extraPhone1} />
              <ReadField label={t.extraPhone2} value={detail.extraPhone2} />
            </div>
          </section>

          <section className="rounded-xl border border-[#EAECF0] bg-white p-5">
            <h2 className="mb-4 text-sm font-semibold text-[#101828]">{t.systemData}</h2>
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
                    <a className="text-[#155EEF]" href={`tel:${detail.contactPhone}`}>
                      {detail.contactPhone}
                    </a>
                  ) : null
                }
              />
              <ReadField label={t.paymentReference} value={detail.paymentReference} />
            </div>
          </section>

          <section className="rounded-xl border border-[#EAECF0] bg-white p-5">
            <h2 className="mb-4 text-sm font-semibold text-[#101828]">{t.history}</h2>
            {historyQuery.isLoading ? (
              <p className="text-sm text-[#667085]">...</p>
            ) : (historyQuery.data?.length ?? 0) === 0 ? (
              <p className="text-sm text-[#667085]">{t.historyEmpty}</p>
            ) : (
              <ol className="space-y-4 border-l border-[#D0D5DD] pl-4">
                {(historyQuery.data ?? []).map((event) => {
                  const actor =
                    event.actorType === 'ADMIN'
                      ? t.actorAdmin
                      : event.actorType === 'USER'
                        ? t.actorCustomer
                        : t.actorSystem
                  return (
                    <li key={event.id} className="relative">
                      <span className="absolute -left-[21px] top-1 size-2.5 rounded-full bg-[#155EEF]" />
                      <div className="text-sm font-medium text-[#101828]">
                        {actor}
                        {event.actorUserId != null ? ` #${event.actorUserId}` : ''}
                        {event.message ? ` — ${event.message}` : ''}
                      </div>
                      <div className="text-xs text-[#667085]">
                        {formatDateTime(event.createdAt)}
                        {event.fromStatus || event.toStatus
                          ? ` · ${event.fromStatus ?? '—'} → ${event.toStatus ?? '—'}`
                          : ''}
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

        <aside className="h-fit space-y-4 rounded-xl border border-[#EAECF0] bg-white p-5">
          <h2 className="text-sm font-semibold text-[#101828]">{t.manage}</h2>

          <label className="block text-sm">
            <span className="mb-1 block text-[#667085]">{t.status}</span>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as BolOdeStatus)}
              disabled={locked}
              className="h-10 w-full rounded-lg border border-[#D0D5DD] px-3 disabled:bg-[#F2F4F7]"
            >
              {BOL_ODE_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {statusLabel(t, s)}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-sm">
            <span className="mb-1 block text-[#667085]">{t.assignedAdmin}</span>
            <select
              value={assignedAdminUserId}
              onChange={(e) => setAssignedAdminUserId(e.target.value)}
              disabled={locked}
              className="h-10 w-full rounded-lg border border-[#D0D5DD] px-3 disabled:bg-[#F2F4F7]"
            >
              <option value="">—</option>
              {(adminsQuery.data?.admins ?? []).map((a) => (
                <option key={a.id} value={String(a.id)}>
                  {a.fullName ?? `#${a.id}`}
                  {a.id === meId ? ` (${t.you})` : ''}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-sm">
            <span className="mb-1 block text-[#667085]">{t.declineReason}</span>
            <textarea
              value={declineReason}
              onChange={(e) => setDeclineReason(e.target.value)}
              disabled={!declineEnabled || locked}
              rows={4}
              className="w-full rounded-lg border border-[#D0D5DD] px-3 py-2 disabled:bg-[#F2F4F7] disabled:text-[#98A2B3]"
            />
          </label>

          <label
            className={`flex items-center gap-2 text-sm ${declineEnabled ? '' : 'opacity-50'}`}
          >
            <input
              type="checkbox"
              checked={declineVisible}
              disabled={!declineEnabled || locked}
              onChange={(e) => setDeclineVisible(e.target.checked)}
            />
            {t.declineVisible}
          </label>

          <label className="block text-sm">
            <span className="mb-1 block text-[#667085]">{t.internalNote}</span>
            <textarea
              value={internalNote}
              onChange={(e) => setInternalNote(e.target.value)}
              disabled={locked}
              rows={3}
              className="w-full rounded-lg border border-[#D0D5DD] px-3 py-2 disabled:bg-[#F2F4F7]"
            />
          </label>

          {formError ? <p className="text-sm text-[#B42318]">{formError}</p> : null}
          {savedFlash ? <p className="text-sm text-[#166728]">{t.saved}</p> : null}

          <div className="border-t border-dashed border-[#D0D5DD] pt-4">
            <button
              type="button"
              onClick={() => void onAssign()}
              disabled={!canAssign || assignMutation.isPending}
              className="h-10 w-full rounded-lg border border-[#00B4CC] text-sm font-medium text-[#00879A] disabled:border-[#D0D5DD] disabled:text-[#98A2B3]"
            >
              + {t.assign}
            </button>
            <p className="mt-2 text-xs text-[#667085]">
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
            detail.status === 'DECLINED' ? null : reopenOpen ? (
              <div className="space-y-2 rounded-lg border border-[#FEC84B] bg-[#FFFAEB] p-3">
                <p className="text-xs text-[#93370D]">{t.reopenWarning}</p>
                <textarea
                  value={reopenReason}
                  onChange={(e) => setReopenReason(e.target.value)}
                  placeholder={t.reopenReason}
                  rows={3}
                  className="w-full rounded-lg border border-[#D0D5DD] px-3 py-2 text-sm"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => void onReopen()}
                    disabled={!reopenReason.trim() || reopenMutation.isPending}
                    className="h-9 flex-1 rounded-lg bg-[#155EEF] text-sm font-medium text-white disabled:opacity-50"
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
                onClick={() => setReopenOpen(true)}
                className="h-10 w-full rounded-lg border border-[#155EEF] text-sm font-medium text-[#155EEF]"
              >
                {t.edit}
              </button>
            )
          ) : (
            <button
              type="button"
              onClick={() => void onSave()}
              disabled={updateMutation.isPending}
              className="h-10 w-full rounded-lg bg-[#155EEF] text-sm font-medium text-white disabled:opacity-60"
            >
              {updateMutation.isPending ? t.saving : t.save}
            </button>
          )}
        </aside>
      </div>
    </div>
  )
}
