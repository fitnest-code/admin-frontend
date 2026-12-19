import { cn } from '@/lib/utils'

const CARD = 'flex flex-col gap-5 rounded-[12px] border border-[#ececed] bg-white p-4 sm:p-5'

/** One grey placeholder block; size it with className. */
export function Bone({ className }: { className?: string }) {
  return <div aria-hidden className={cn('animate-pulse rounded-[4px] bg-[#eef3f6]', className)} />
}

/** Label/value rows, same grid as the real InfoList / Rows. */
function RowsBone({ count, label = 'w-24' }: { count: number; label?: string }) {
  return (
    <div className="divide-y divide-[#f1f5f9]">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="grid grid-cols-1 gap-2 py-3.5 first:pt-0 last:pb-0 sm:grid-cols-[180px_1fr] sm:gap-6">
          <Bone className={cn('h-3.5', label)} />
          <Bone className={cn('h-4', i % 3 === 0 ? 'w-40' : i % 3 === 1 ? 'w-28' : 'w-52')} />
        </div>
      ))}
    </div>
  )
}

function MeterBone() {
  return (
    <div className="flex flex-col gap-3 rounded-[6px] border border-[#e6ebf0] p-4">
      <Bone className="h-3.5 w-24" />
      <Bone className="h-6 w-20" />
      <Bone className="h-1.5 w-full rounded-full" />
    </div>
  )
}

/** Whole customer page while the profile loads: header, tabs, profile cards. */
export function CustomerDetailSkeleton() {
  return (
    <div className="flex w-full flex-col gap-5 pb-12" aria-busy aria-label="Yüklənir">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Bone className="size-8 rounded-[6px]" />
          <Bone className="size-9 rounded-[6px]" />
          <Bone className="h-5 w-40" />
          <Bone className="h-[26px] w-16 rounded-[6px]" />
        </div>
        <div className="flex gap-2">
          <Bone className="h-9 w-24 rounded-[6px]" />
          <Bone className="h-9 w-36 rounded-[6px]" />
        </div>
      </div>
      <div className="flex border-b border-[#e6ebf0]">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex flex-1 justify-center pt-1 pb-3"><Bone className="h-4 w-32" /></div>
        ))}
      </div>
      <div className="grid items-start gap-5 lg:grid-cols-[1fr_320px]">
        <div className="flex flex-col gap-5">
          <div className={CARD}><Bone className="h-4 w-36" /><RowsBone count={8} /></div>
          <div className={CARD}><Bone className="h-4 w-28" /><RowsBone count={3} /></div>
        </div>
        <div className={CARD}>
          <Bone className="h-4 w-28" />
          <div className="flex flex-col gap-2">{Array.from({ length: 7 }, (_, i) => <Bone key={i} className="h-9 w-full rounded-[6px]" />)}</div>
        </div>
      </div>
    </div>
  )
}

/** Abunəlik tab: plan line, three meters, dates; freeze card; primary gym card. */
export function SubscriptionSkeleton() {
  return (
    <div className="flex flex-col gap-5" aria-busy aria-label="Yüklənir">
      <div className={CARD}>
        <div className="flex items-center gap-2.5">
          <Bone className="h-7 w-24" />
          <Bone className="h-7 w-14" />
          <Bone className="h-4 w-16" />
          <Bone className="h-4 w-14" />
        </div>
        <div className="grid gap-3 sm:grid-cols-3"><MeterBone /><MeterBone /><MeterBone /></div>
        <RowsBone count={3} />
      </div>
      <div className={CARD}>
        <div className="flex flex-col gap-2"><Bone className="h-4 w-36" /><Bone className="h-3.5 w-80 max-w-full" /></div>
        <div className="flex gap-2">{Array.from({ length: 7 }, (_, i) => <Bone key={i} className="size-10 rounded-[6px]" />)}</div>
      </div>
      <PrimaryGymSkeleton />
    </div>
  )
}

/** Əsas zal card: title, rows, two usage tiles, history header. */
export function PrimaryGymSkeleton() {
  return (
    <div className={CARD} aria-busy aria-label="Yüklənir">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5"><Bone className="h-4 w-20" /><Bone className="h-[26px] w-14 rounded-[6px]" /></div>
        <Bone className="h-9 w-36 rounded-[6px]" />
      </div>
      <RowsBone count={4} />
      <div className="grid gap-3 sm:grid-cols-2"><MeterBone /><MeterBone /></div>
      <Bone className="h-4 w-36" />
      <div className="flex flex-col gap-3 rounded-[10px] border border-[#e6ebf0] p-4">
        {[0, 1, 2].map((i) => <Bone key={i} className="h-4 w-full" />)}
      </div>
    </div>
  )
}

/** Count line under a tab title ("23 ödəniş") while the first page loads. */
export function CountBone() {
  return <Bone className="mt-0.5 h-3 w-16" />
}
