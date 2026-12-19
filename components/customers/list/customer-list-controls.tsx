'use client'

import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, Search } from 'lucide-react'
import { HourglassIcon, SnowIcon, UserCheck01Icon, UserGroupIcon, UserRemove01Icon, UserTime01Icon } from '@hugeicons/core-free-icons'
import { StatCard } from '@/components/ui/stat-card'
import { cn } from '@/lib/utils'
import { FilterMenu } from '@/components/ui/list-toolbar'
import { useT } from '@/lib/i18n'
import type { CustomerSubscriptionType, SubscriptionPackageName } from '@/modules/customers'
import { useI18nStore } from '@/lib/i18n'
import { getDurationOptions, getSortOptions, getSubscriptionStatusOptions } from './customer-list-constants'
import type { CustomerSortValue } from './customer-list-utils'

function SortDropdown({
  value,
  onChange,
}: {
  value: CustomerSortValue | null
  onChange: (v: CustomerSortValue | null) => void
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const t = useT()

  useEffect(() => {
    function handleMouseDown(event: MouseEvent) {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false)
    }

    document.addEventListener('mousedown', handleMouseDown)
    return () => document.removeEventListener('mousedown', handleMouseDown)
  }, [])

  const sortOptions = getSortOptions(t.lists)
  const current = sortOptions.find((option) => option.value === value)

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((prev) => !prev)}
        type="button"
        aria-expanded={open}
        className="fn-select"
      >
        {current ? current.label : t.lists.sortLabel}
        <ChevronDown size={14} />
      </button>
      {open && (
        <div role="listbox" className="fn-menu is-right right-0 w-72">
          <p className="fn-menu-head">{t.lists.sortLabel}</p>
          {sortOptions.map((option) => (
            <button
              key={option.value}
              onClick={() => {
                onChange(option.value)
                setOpen(false)
              }}
              role="option"
              aria-selected={value === option.value}
              className="fn-menu-item"
            >
              <Check size={14} className={cn('fn-menu-check', !(value === option.value) && 'opacity-0')} />
              {option.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function CustomerStats({
  total,
  last7,
  expired,
  active,
  frozen,
  pending,
  trends,
  trendEnd,
  loading,
  selectedStatus,
  onStatusClick,
}: {
  total: number
  last7: number
  expired: number
  active: number
  frozen: number
  pending: number
  trends?: { total: number[]; last7Days: number[]; finished: number[]; active: number[]; frozen: number[] }
  /** Last day of the trends (yyyy-MM-dd), i.e. today. */
  trendEnd?: string
  loading?: boolean
  selectedStatus?: Exclude<CustomerSubscriptionType, 'ALL'> | null
  onStatusClick?: (status: Exclude<CustomerSubscriptionType, 'ALL'> | null) => void
}) {
  const t = useT()
  // Same card size as the loaded state, so nothing shifts when the numbers arrive.
  if (loading) {
    return (
      <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6" role="status" aria-label="Loading">
        {Array.from({ length: 6 }, (_, i) => (
          <span key={i} aria-hidden className="fn-stat is-skeleton">
            <span className="fn-stat-label">
              <span className="fn-skeleton !h-7 !w-7 !rounded-[8px]" />
              <span className="fn-skeleton !w-24" />
            </span>
            <span className="fn-skeleton !h-7 !w-16" />
            <span className="fn-trend"><span className="fn-skeleton !h-full !w-full !rounded-none" /></span>
          </span>
        ))}
      </div>
    )
  }
  return (
    <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      <StatCard
        icon={UserGroupIcon}
        color="#00b4cc"
        label={t.lists.statTotalCustomers}
        trend={trends?.total}
        trendEnd={trendEnd}
        value={total}
        active={selectedStatus === null || selectedStatus === undefined}
        onClick={() => onStatusClick?.(null)}
      />
      <StatCard
        icon={HourglassIcon}
        color="#f5a524"
        label={t.lists.statLast7Days}
        trend={trends?.last7Days}
        trendEnd={trendEnd}
        value={last7}
        active={selectedStatus === 'LAST_7_DAYS'}
        onClick={() => onStatusClick?.('LAST_7_DAYS')}
      />
      <StatCard
        icon={UserRemove01Icon}
        color="#e5484d"
        label={t.lists.statExpired}
        trend={trends?.finished}
        trendEnd={trendEnd}
        value={expired}
        active={selectedStatus === 'FINISHED'}
        onClick={() => onStatusClick?.('FINISHED')}
      />
      <StatCard
        icon={UserCheck01Icon}
        color="#30a46c"
        label={t.lists.statActive}
        trend={trends?.active}
        trendEnd={trendEnd}
        value={active}
        active={selectedStatus === 'ACTIVE'}
        onClick={() => onStatusClick?.('ACTIVE')}
      />
      <StatCard
        icon={SnowIcon}
        color="#3e63dd"
        label={t.lists.statFrozen}
        trend={trends?.frozen}
        trendEnd={trendEnd}
        value={frozen}
        active={selectedStatus === 'FROZEN'}
        onClick={() => onStatusClick?.('FROZEN')}
      />
      <StatCard
        icon={UserTime01Icon}
        color="#8e4ec6"
        label={t.lists.statusPendingRegistration}
        value={pending}
        active={selectedStatus === 'PENDING_REGISTRATION'}
        onClick={() => onStatusClick?.('PENDING_REGISTRATION')}
      />
    </div>
  )
}

export function CustomerFilters({
  search,
  onSearchChange,
  packageOptions,
  selectedPackageId,
  onPackageChange,
  duration,
  onDurationChange,
  subscriptionStatus,
  onSubscriptionStatusChange,
  sortBy,
  onSortChange,
}: {
  search: string
  onSearchChange: (value: string) => void
  packageOptions: SubscriptionPackageName[]
  selectedPackageId: number | null
  onPackageChange: (value: number | null) => void
  duration: number | null
  onDurationChange: (value: number | null) => void
  subscriptionStatus: Exclude<CustomerSubscriptionType, 'ALL'> | null
  onSubscriptionStatusChange: (value: Exclude<CustomerSubscriptionType, 'ALL'> | null) => void
  sortBy: CustomerSortValue | null
  onSortChange: (value: CustomerSortValue | null) => void
}) {
  const t = useT()
  const locale = useI18nStore((state) => state.locale)
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 w-full">
      <div className="relative flex-1 min-w-[280px]">
        <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <input
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder={t.lists.searchPlaceholder}
          className="h-[40px] w-full rounded-lg border border-border bg-card pl-11 pr-4 text-sm font-medium outline-none focus:border-[#00B4CC] transition-all duration-200 shadow-sm"
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <FilterMenu
          label={t.lists.filterPackages}
          options={(Array.isArray(packageOptions) ? packageOptions : []).map((option) => ({
            value: option.id,
            label: option.name,
          }))}
          selected={selectedPackageId}
          onChange={(value) => onPackageChange(value as number | null)}
        />
        <FilterMenu
          label={t.lists.filterDuration}
          options={getDurationOptions(t.lists, locale)}
          selected={duration}
          onChange={(value) => onDurationChange(value as number | null)}
        />
        <FilterMenu
          label={t.lists.filterSubscription}
          options={getSubscriptionStatusOptions(t.lists)}
          selected={subscriptionStatus}
          onChange={(value) => onSubscriptionStatusChange(value as Exclude<CustomerSubscriptionType, 'ALL'> | null)}
        />
        <SortDropdown value={sortBy} onChange={onSortChange} />
      </div>
    </div>
  )
}
