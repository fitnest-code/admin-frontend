'use client'

import { useEffect, useMemo, useState } from 'react'
import { Minus, Pencil, Plus, ShieldOff, Snowflake } from 'lucide-react'
import { toast } from 'sonner'
import {
  useCustomerCurrentSubscriptionQuery,
  useFreezeCustomerSubscriptionMutation,
  useUnfreezeCustomerSubscriptionMutation,
  useUpdateEntryLimitMutation,
} from '@/modules/customers/hooks/use-customers-query'
import { useAuthStore } from '@/lib/store/auth-store'
import { cn } from '@/lib/utils'
import { ApiError } from '@/lib/api/client'
import { StatusBadge, type StatusTone } from '@/components/ui/status-badge'
import { PlanBadge } from '@/components/subscriptions/plan-face'
import { CHOICE, CHOICE_ON, EmptyBox, PRIMARY_BUTTON, SECONDARY_BUTTON, StepFooter } from '@/components/gyms/wizard/wizard-ui'
import { AssignSubscriptionModal } from '../modals/assign-subscription-modal'
import { PrimaryGymCard } from '../membership/primary-gym-card'
import { PaymentMethod } from '@/components/payments/payment-method'

const AZ_MONTHS = [
  'Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'İyun',
  'İyul', 'Avqust', 'Sentyabr', 'Oktyabr', 'Noyabr', 'Dekabr',
]

function formatDate(dateStr: string): string {
  if (!dateStr) return 'Məlumat yoxdur'
  try {
    const d = new Date(dateStr)
    if (isNaN(d.getTime())) return dateStr
    return `${d.getDate()} ${AZ_MONTHS[d.getMonth()]} ${d.getFullYear()}`
  } catch {
    return dateStr
  }
}

function getDaysRemaining(endDateStr: string): number {
  if (!endDateStr) return -1
  try {
    const end = new Date(endDateStr)
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    end.setHours(0, 0, 0, 0)
    return Math.ceil((end.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
  } catch {
    return -1
  }
}

const CARD = 'flex flex-col gap-5 rounded-[12px] border border-[#ececed] bg-white p-4 sm:p-5'

const STATUS: Record<string, [string, StatusTone]> = {
  ACTIVE: ['Aktiv', 'success'],
  FROZEN: ['Dondurulub', 'info'],
  PENDING: ['Gözləmədə', 'warning'],
  FINISHED: ['Bitib', 'neutral'],
  EXPIRED: ['Bitib', 'neutral'],
  CANCELLED: ['Ləğv edilib', 'danger'],
}

/** One number the admin reads at a glance, with a bar showing how much is left. */
function Meter({ label, value, total, unit, note, children }: { label: string; value: number; total: number; unit?: string; note?: string; children?: React.ReactNode }) {
  const pct = total > 0 ? Math.min(100, Math.max(0, Math.round((value / total) * 100))) : 0
  const low = total > 0 && pct <= 15
  return (
    <div className="flex flex-col gap-2 rounded-[6px] border border-[#e6ebf0] p-3.5">
      <span className="text-[12.5px] text-[#64748b]">{label}</span>
      {children ?? (
        <span className="text-[20px] font-semibold leading-7 text-[#14234b] tabular-nums">
          {value}
          <span className="text-[13px] font-normal text-[#64748b]"> / {total}{unit ? ` ${unit}` : ''}</span>
        </span>
      )}
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#eef3f6]">
        <div className={cn('h-full rounded-full transition-[width] duration-500 ease-out', low ? 'bg-[#e5484d]' : 'bg-[#00b4cc]')} style={{ width: `${pct}%` }} />
      </div>
      {note ? <span className="text-[12px] text-[#64748b]">{note}</span> : null}
    </div>
  )
}

function Rows({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <dl className="divide-y divide-[#f1f5f9]">
      {rows.map(([label, value]) => (
        <div key={label} className="grid grid-cols-1 gap-1 py-3 first:pt-0 last:pb-0 sm:grid-cols-[180px_1fr] sm:gap-6">
          <dt className="text-[13px] text-[#64748b]">{label}</dt>
          <dd className="text-sm leading-6 text-[#0f172a]">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

export function SubscriptionTab({ userId }: { userId: string }) {
  const [isEditing, setIsEditing] = useState(false)
  const [draftRemaining, setDraftRemaining] = useState(0)
  const [selectedDays, setSelectedDays] = useState(1)
  const { data, isLoading, isError, error, refetch } = useCustomerCurrentSubscriptionQuery(userId)
  const [assignOpen, setAssignOpen] = useState(false)
  const updateLimit = useUpdateEntryLimitMutation(userId)
  const freezeMutation = useFreezeCustomerSubscriptionMutation(userId)
  const unfreezeMutation = useUnfreezeCustomerSubscriptionMutation(userId)

  // Only the system admin (ROLE_ADMIN) may edit / freeze — not gym / super admins.
  const userRole = useAuthStore((s) => s.user?.role)?.toUpperCase()
  const isAdmin = userRole === 'ROLE_ADMIN' || userRole === 'ADMIN'

  const serverRemaining = data?.userRemainingLimit ?? 0
  const availableFreezeDays = data?.availableFreezeDays ?? 0
  const currentlyFrozen = Boolean(data?.currentlyFrozen)
  const canFreeze = Boolean(data?.canFreeze) && availableFreezeDays > 0

  const dayOptions = useMemo(() => {
    const max = Math.max(0, availableFreezeDays)
    return Array.from({ length: max }, (_, i) => i + 1)
  }, [availableFreezeDays])

  useEffect(() => {
    if (!isEditing) {
      setDraftRemaining(serverRemaining)
    }
  }, [serverRemaining, isEditing])

  useEffect(() => {
    if (dayOptions.length === 0) {
      setSelectedDays(1)
      return
    }
    setSelectedDays((prev) =>
      dayOptions.includes(prev) ? prev : dayOptions[dayOptions.length - 1],
    )
  }, [dayOptions])

  if (isLoading) {
    return (
      <div className="flex flex-col gap-5">
        <div className={CARD} aria-busy>
          <div className="h-7 w-40 animate-pulse rounded-[4px] bg-[#eef3f6]" />
          <div className="grid gap-3 sm:grid-cols-3">
            {[0, 1, 2].map((i) => <div key={i} className="h-[92px] animate-pulse rounded-[6px] bg-[#f6f8fa]" />)}
          </div>
        </div>
      </div>
    )
  }

  // The backend answers 404 when the customer has no subscription.
  const none = !data || (isError && error instanceof ApiError && error.status === 404)
  if (none || isError) {
    return (
      <div className="flex flex-col gap-5">
        <div className={CARD}>
          <h2 className="text-[15px] font-semibold text-[#14234b]">Abunəlik</h2>
          {none ? (
            <EmptyBox
              icon={<ShieldOff size={28} />}
              text="Bu müştərinin aktiv abunəliyi yoxdur."
              action={isAdmin ? (
                <button type="button" onClick={() => setAssignOpen(true)} className={PRIMARY_BUTTON}>
                  <Plus size={16} /> Abunəlik təyin et
                </button>
              ) : undefined}
            />
          ) : (
            <EmptyBox
              text="Abunəlik məlumatı yüklənmədi."
              action={<button type="button" onClick={() => refetch()} className={SECONDARY_BUTTON}>Yenidən yoxla</button>}
            />
          )}
        </div>
        {assignOpen && (
          <AssignSubscriptionModal userId={Number(userId)} onClose={() => setAssignOpen(false)} onSuccess={() => { setAssignOpen(false); refetch() }} />
        )}
      </div>
    )
  }

  const discounted = data.discountedPrice > 0 && data.discountedPrice < data.price
  const effectivePrice = discounted ? data.discountedPrice : data.price
  const daysLeft = getDaysRemaining(data.endDate)

  const displayedRemaining = isEditing ? draftRemaining : serverRemaining
  const serverTotal = data.totalEntryLimit ?? 0
  const displayedTotal = Math.max(serverTotal, displayedRemaining)
  const isDirty = draftRemaining !== serverRemaining
  const busy = freezeMutation.isPending || unfreezeMutation.isPending
  const statusKey = currentlyFrozen ? 'FROZEN' : String(data.status || 'ACTIVE').toUpperCase()
  const [statusLabel, statusTone] = STATUS[statusKey] ?? [data.status ?? '—', 'neutral' as StatusTone]
  const totalDays = data.startDate && data.endDate
    ? Math.max(1, Math.round((new Date(data.endDate).getTime() - new Date(data.startDate).getTime()) / 86400000))
    : 0
  const totalFreeze = data.totalFreezeDays ?? availableFreezeDays
  const money = (v: number) => (Number.isFinite(v) ? `${new Intl.NumberFormat('az-AZ', { maximumFractionDigits: 2 }).format(v)} ₼` : '—')


  const handleStartEdit = () => {
    setDraftRemaining(serverRemaining)
    setIsEditing(true)
  }

  const handleCancel = () => {
    setDraftRemaining(serverRemaining)
    setIsEditing(false)
  }

  const handleSave = () => {
    if (!isDirty) {
      setIsEditing(false)
      return
    }
    updateLimit.mutate(
      { remainingLimit: draftRemaining },
      {
        onSuccess: () => {
          toast.success('Giriş limiti yeniləndi')
          setIsEditing(false)
        },
        onError: (err) => {
          toast.error(err instanceof Error ? err.message : 'Giriş limiti yenilənmədi')
        },
      },
    )
  }

  const handleFreeze = () => {
    if (!canFreeze) {
      toast.error(
        availableFreezeDays <= 0
          ? 'Bu abunəlik üçün qalan dondurma günü yoxdur.'
          : 'Abunəlik hazırda dondurula bilməz.',
      )
      return
    }
    freezeMutation.mutate(selectedDays, {
      onSuccess: () => {
        toast.success(`Abunəlik ${selectedDays} günlüyə donduruldu`)
      },
      onError: (err) => {
        toast.error(err instanceof Error ? err.message : 'Abunəlik dondurulmadı')
      },
    })
  }

  const handleUnfreeze = () => {
    unfreezeMutation.mutate(undefined, {
      onSuccess: () => {
        toast.success('Abunəlik yenidən aktivləşdirildi')
      },
      onError: (err) => {
        toast.error(err instanceof Error ? err.message : 'Dondurma bitirilmədi')
      },
    })
  }

  return (
    <div className="flex flex-col gap-5">
      <div className={CARD}>
        {/* What the customer has: package, state, length and price on one line */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-2.5">
            <PlanBadge id={data.packageId} name={data.packageName || '—'} />
            <StatusBadge tone={statusTone} className="h-7 rounded-[4px] text-[13px]">{statusLabel}</StatusBadge>
            <span className="text-[13px] text-[#64748b]">{data.optionDuration || 1} aylıq</span>
            <span className="text-[13px] text-[#cbd5e1]" aria-hidden>|</span>
            <span className="text-sm font-semibold text-[#14234b] tabular-nums">{money(effectivePrice)}</span>
            {discounted ? <span className="text-[13px] text-[#94a3b8] line-through tabular-nums">{money(data.price)}</span> : null}
          </div>
          {isAdmin && !isEditing ? (
            <button type="button" onClick={handleStartEdit} className="fn-control">
              <Pencil size={14} />
              <span>Limiti dəyiş</span>
            </button>
          ) : null}
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <Meter label="Qalan giriş" value={displayedRemaining} total={displayedTotal}>
            {isEditing ? (
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setDraftRemaining((v) => Math.max(0, v - 1))} disabled={draftRemaining <= 0 || updateLimit.isPending} aria-label="Azalt" className={cn(SECONDARY_BUTTON, 'size-8 px-0')}>
                  <Minus size={14} />
                </button>
                <input
                  type="number"
                  min={0}
                  aria-label="Qalan giriş"
                  value={draftRemaining}
                  onChange={(e) => setDraftRemaining(Math.max(0, Math.floor(Number(e.target.value) || 0)))}
                  className="h-8 w-16 rounded-[6px] border border-[#dfe5eb] text-center text-[15px] font-semibold text-[#14234b] tabular-nums outline-none focus:border-[#00b4cc]"
                />
                <button type="button" onClick={() => setDraftRemaining((v) => v + 1)} disabled={updateLimit.isPending} aria-label="Artır" className={cn(SECONDARY_BUTTON, 'size-8 px-0')}>
                  <Plus size={14} />
                </button>
                <span className="text-[13px] text-[#64748b] tabular-nums">/ {displayedTotal}</span>
              </div>
            ) : undefined}
          </Meter>
          <Meter
            label="Bitməsinə qalan"
            value={Math.max(0, daysLeft)}
            total={totalDays}
            unit="gün"
            note={!data.endDate ? undefined : daysLeft < 0 ? 'Müddət bitib' : daysLeft <= 7 ? 'Son həftədir' : undefined}
          />
          <Meter
            label="Dondurma günləri"
            value={availableFreezeDays}
            total={totalFreeze}
            unit="gün"
            note={currentlyFrozen && data.unfreezesAt ? `${formatDate(data.unfreezesAt)} tarixinə qədər dondurulub` : undefined}
          />
        </div>

        <Rows
          rows={[
            ['Başlama tarixi', formatDate(data.startDate)],
            ['Bitmə tarixi', formatDate(data.endDate)],
            ['Ödəniş üsulu', <PaymentMethod key="m" method={data.paymentMethod} />],
          ]}
        />

        {isEditing ? (
          <StepFooter resetLabel="Ləğv et" nextLabel="Yadda saxla" onReset={handleCancel} onNext={handleSave} busy={updateLimit.isPending} idle={!isDirty} />
        ) : null}
      </div>

      {/* Freezing: pick days, then one clear action */}
      <div className={CARD}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            <h2 className="text-[15px] font-semibold text-[#14234b]">Abunəliyi dondur</h2>
            <p className="text-[12.5px] text-[#64748b]">
              {currentlyFrozen
                ? `Abunəlik dondurulub${data.unfreezesAt ? `, ${formatDate(data.unfreezesAt)} tarixində açılacaq` : ''}.`
                : `Müştəri bu abunəlikdə ${availableFreezeDays} gün dondura bilər. Dondurulan günlər bitmə tarixinə əlavə olunur.`}
            </p>
          </div>
          {currentlyFrozen && isAdmin ? (
            <button type="button" onClick={handleUnfreeze} disabled={busy} className={SECONDARY_BUTTON}>
              {unfreezeMutation.isPending ? 'Açılır…' : 'Dondurmanı bitir'}
            </button>
          ) : null}
        </div>

        {!isAdmin ? (
          <p className="text-[12.5px] text-[#64748b]">Dondurma yalnız sistem admin tərəfindən edilə bilər.</p>
        ) : currentlyFrozen ? null : canFreeze ? (
          <div className="flex flex-wrap items-center gap-2">
            {dayOptions.map((d) => (
              <button key={d} type="button" onClick={() => setSelectedDays(d)} disabled={busy} aria-pressed={selectedDays === d} className={cn(CHOICE, 'min-w-10 px-0 tabular-nums', selectedDays === d && CHOICE_ON)}>
                {d}
              </button>
            ))}
            <button type="button" onClick={handleFreeze} disabled={busy || !dayOptions.includes(selectedDays)} className={cn(PRIMARY_BUTTON, 'ml-auto')}>
              <Snowflake size={15} />
              {freezeMutation.isPending ? 'Dondurulur…' : `${selectedDays} gün dondur`}
            </button>
          </div>
        ) : (
          <p className="text-[12.5px] text-[#64748b]">
            {availableFreezeDays <= 0 ? 'Bu abunəlik üçün dondurma günü qalmayıb.' : 'Abunəlik hazırda dondurula bilməz.'}
          </p>
        )}
      </div>

      <PrimaryGymCard userId={userId} subscriptionId={data.subscriptionId} packageId={data.packageId} />
    </div>
  )
}
