'use client'

import { useEffect, useMemo, useState } from 'react'
import { AlertCircle, Minus, Pencil, Plus, ShieldOff, Snowflake } from 'lucide-react'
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
import { PlanMark, planTier } from '@/components/subscriptions/plan-face'
import { CHOICE, CHOICE_ON, EmptyBox, PRIMARY_BUTTON, SECONDARY_BUTTON, StepFooter } from '@/components/gyms/wizard/wizard-ui'
import { AssignSubscriptionModal } from '../modals/assign-subscription-modal'
import { PrimaryGymCard } from '../membership/primary-gym-card'
import { SubscriptionSkeleton } from '../customer-skeletons'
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

const DAY = 86_400_000

const startOfDay = (value: string | Date) => {
  const d = new Date(value)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

/** What is left of a whole, as a ring beside the number. Red when 15% or less is left, unless `alertLow` is off. */
function RingStat({
  label,
  value,
  total,
  unit,
  note,
  color = '#00b4cc',
  alertLow = true,
  children,
}: {
  label: string
  value: number
  total: number
  unit?: string
  note?: React.ReactNode
  color?: string
  alertLow?: boolean
  children?: React.ReactNode
}) {
  const share = total > 0 ? Math.min(1, Math.max(0, value / total)) : 0
  const low = alertLow && total > 0 && share <= 0.15
  const stroke = low ? '#e5484d' : color
  const r = 26
  const length = 2 * Math.PI * r
  return (
    <div className="flex items-center gap-4 py-4 sm:px-5 sm:first:pl-0 sm:last:pr-0">
      <div className="relative size-16 shrink-0" role="img" aria-label={`${label}: ${value} / ${total}`}>
        <svg viewBox="0 0 64 64" className="size-16 -rotate-90">
          <circle cx="32" cy="32" r={r} fill="none" stroke="#eef3f6" strokeWidth="6" />
          {share > 0 ? <circle
            cx="32"
            cy="32"
            r={r}
            fill="none"
            stroke={stroke}
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={`${length * share} ${length}`}
            className="transition-[stroke-dasharray] duration-500 ease-out"
          /> : null}
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-[12px] font-semibold text-[#14234b] tabular-nums">
          {Math.round(share * 100)}%
        </span>
      </div>
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-[12.5px] text-[#64748b]">{label}</span>
        {children ?? (
          <span className="text-[22px] font-semibold leading-7 text-[#14234b] tabular-nums">
            {value}
            <span className="text-[13px] font-normal text-[#64748b]"> / {total}{unit ? ` ${unit}` : ''}</span>
          </span>
        )}
        {note ? <span className={cn('text-[12px]', low ? 'text-[#c4262e]' : 'text-[#64748b]')}>{note}</span> : null}
      </div>
    </div>
  )
}

/** Start → end on one bar: the days gone, today, and the frozen days still ahead. */
function Timeline({ start, end, frozenUntil }: { start: string; end: string; frozenUntil?: string | null }) {
  const from = startOfDay(start)
  const to = startOfDay(end)
  const span = Math.max(DAY, to - from)
  const at = (t: number) => Math.min(100, Math.max(0, ((t - from) / span) * 100))
  const today = at(startOfDay(new Date()))
  const frozenEnd = frozenUntil ? at(startOfDay(frozenUntil)) : null
  return (
    <div className="flex flex-col gap-2">
      <div className="relative h-2.5 rounded-full bg-[#eef3f6]">
        <div className="absolute inset-y-0 left-0 rounded-full bg-[#00b4cc]" style={{ width: `${today}%` }} />
        {frozenEnd !== null && frozenEnd > today ? (
          <div
            className="absolute inset-y-0 rounded-full bg-[repeating-linear-gradient(135deg,#8aa8ff_0_4px,#c7d5ff_4px_8px)]"
            style={{ left: `${today}%`, width: `${frozenEnd - today}%` }}
            title={`${formatDate(frozenUntil!)} tarixinə qədər dondurulub`}
          />
        ) : null}
        <span
          className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white bg-[#14234b] shadow-[0_0_0_1px_#e2e8f0]"
          style={{ left: `${today}%` }}
          aria-hidden
        />
      </div>
      <div className="flex items-start justify-between gap-3 text-[12.5px]">
        <span className="flex flex-col">
          <span className="text-[#64748b]">Başlama</span>
          <span className="font-medium text-[#14234b]">{formatDate(start)}</span>
        </span>
        {frozenEnd !== null && frozenEnd > today ? (
          <span className="flex items-center gap-1.5 self-end text-[#3b5bdb]">
            <Snowflake size={13} aria-hidden /> {formatDate(frozenUntil!)} tarixinə qədər
          </span>
        ) : null}
        <span className="flex flex-col text-right">
          <span className="text-[#64748b]">Bitmə</span>
          <span className="font-medium text-[#14234b]">{formatDate(end)}</span>
        </span>
      </div>
    </div>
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

  if (isLoading) return <SubscriptionSkeleton />

  // The backend answers 404 when the customer has no subscription.
  const none = !data || (isError && error instanceof ApiError && error.status === 404)
  if (none || isError) {
    return (
      <div className="flex flex-col gap-5">
        <div className={CARD}>
          <h2 className="text-[15px] font-semibold text-[#14234b]">Abunəlik</h2>
          {none ? (
            <EmptyBox
              icon={<ShieldOff strokeWidth={1.75} />}
              text="Aktiv abunəlik yoxdur"
              description="Abunəlik təyin edildikdə burada görünəcək."
              action={isAdmin ? (
                <button type="button" onClick={() => setAssignOpen(true)} className={PRIMARY_BUTTON}>
                  <Plus size={16} /> Abunəlik təyin et
                </button>
              ) : undefined}
            />
          ) : (
            <EmptyBox
              icon={<AlertCircle strokeWidth={1.75} />}
              text="Abunəlik məlumatı yüklənmədi"
              description="Bir az sonra yenidən yoxlayın."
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
  const tier = planTier(data.packageName || '')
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
        {/* What the customer has: the plan, its state, length, price and how it was paid */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            {tier ? <PlanMark tier={tier} className="size-12 rounded-2xl [&>span]:size-8" /> : null}
            <div className="flex min-w-0 flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[17px] font-semibold text-[#14234b]">{data.packageName || '—'}</h2>
                <StatusBadge tone={statusTone} className="h-6 rounded-[4px] text-[12.5px]">{statusLabel}</StatusBadge>
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-[#64748b]">
                <span>{data.optionDuration || 1} aylıq</span>
                <span aria-hidden>·</span>
                <span className="font-semibold text-[#14234b] tabular-nums">{money(effectivePrice)}</span>
                {discounted ? <span className="text-[#94a3b8] line-through tabular-nums">{money(data.price)}</span> : null}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {data.paymentMethod ? <PaymentMethod method={data.paymentMethod} /> : null}
            {isAdmin && !isEditing ? (
              <button type="button" onClick={handleStartEdit} className="fn-control">
                <Pencil size={14} />
                <span>Limiti dəyiş</span>
              </button>
            ) : null}
          </div>
        </div>

        <div className="grid border-y border-[#f1f5f9] sm:grid-cols-3 sm:divide-x sm:divide-[#f1f5f9] max-sm:divide-y max-sm:divide-[#f1f5f9]">
          <RingStat
            label="Qalan giriş"
            value={displayedRemaining}
            total={displayedTotal}
            note={displayedTotal > 0 ? `${displayedTotal - displayedRemaining} giriş istifadə edilib` : undefined}
          >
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
          </RingStat>
          <RingStat
            label="Bitməsinə qalan"
            value={Math.max(0, daysLeft)}
            total={totalDays}
            unit="gün"
            note={!data.endDate ? undefined : daysLeft < 0 ? 'Müddət bitib' : daysLeft <= 7 ? 'Son həftədir' : `${Math.max(0, totalDays - daysLeft)} gün keçib`}
          />
          <RingStat
            label="Dondurma günləri"
            value={availableFreezeDays}
            total={totalFreeze}
            unit="gün"
            color="#5b7cfa"
            alertLow={false}
            note={currentlyFrozen ? 'Hazırda dondurulub' : totalFreeze > 0 ? `${Math.max(0, totalFreeze - availableFreezeDays)} gün istifadə edilib` : undefined}
          />
        </div>

        {data.startDate && data.endDate ? (
          <Timeline start={data.startDate} end={data.endDate} frozenUntil={currentlyFrozen ? data.unfreezesAt : null} />
        ) : null}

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
