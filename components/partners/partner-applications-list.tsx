'use client'

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check } from 'lucide-react'
import Image from 'next/image'
import { cn } from '@/lib/utils'
import { useT } from '@/lib/i18n'
import { useCustomersQuery } from '@/modules/customers'
import {
  usePartnerLeadFiltersQuery,
  usePartnerLeadsQuery,
  useUpdatePartnerLeadMutation,
  type PartnerLead,
  type PartnerLeadStatus,
} from '@/modules/partner-applications'
import { AdminDataTable, type AdminDataTableColumn } from '@/components/ui/admin-data-table'

const PAGE_SIZE = 10

const STATUS_STYLES: Record<PartnerLeadStatus, string> = {
  NEW: 'bg-[#155EEF]',
  CONTACTED_WAITING: 'bg-[#AD46FF]',
  REJECTED: 'bg-[#94979C]',
  AWAITING_DETAILS: 'bg-[#EC972F]',
  APPROVED: 'bg-[#166728]',
  CONTRACT_SIGNED: 'bg-[#0B4F6C]',
}

const STATUSES: PartnerLeadStatus[] = [
  'NEW',
  'CONTACTED_WAITING',
  'REJECTED',
  'AWAITING_DETAILS',
  'APPROVED',
  'CONTRACT_SIGNED',
]

type DateFilter = 'today' | '7' | '30' | 'custom' | null

type MenuPosition = {
  top: number
  left: number
  width: number
  maxHeight: number
  placement: 'bottom' | 'top'
}

function padId(id: number) {
  return String(id).padStart(7, '0')
}

function formatAzPhone(phone: string) {
  const digits = phone.replace(/\D/g, '')
  if (digits.length === 12 && digits.startsWith('994')) {
    return `+994 ${digits.slice(3, 5)} ${digits.slice(5, 8)} ${digits.slice(8, 10)} ${digits.slice(10, 12)}`
  }
  return phone
}

function formatDate(value: string | null | undefined) {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '-'
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Baku',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date)
}

function isoDate(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function dateRange(
  filter: DateFilter,
  customFrom: string,
  customTo: string,
): { from?: string; to?: string } {
  if (!filter) return {}
  if (filter === 'custom') {
    const from = customFrom || undefined
    const to = customTo || undefined
    if (!from && !to) return {}
    return { from, to }
  }
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const to = isoDate(today)
  if (filter === 'today') return { from: to, to }
  const from = new Date(today)
  from.setDate(today.getDate() - (filter === '7' ? 6 : 29))
  return { from: isoDate(from), to }
}

function normalizeSearch(value: string): string | undefined {
  const trimmed = value.trim()
  if (!trimmed) return undefined
  const compact = trimmed.replace(/[\s()\-]/g, '')
  // Local AZ format: 0XXXXXXXXX (10 digits) -> +994XXXXXXXXX
  if (/^0\d{9}$/.test(compact)) return `+994${compact.slice(1)}`
  // 994XXXXXXXXX without plus
  if (/^994\d{9}$/.test(compact)) return `+${compact}`
  // Already international AZ format
  if (/^\+994\d{9}$/.test(compact)) return compact
  // Phone-like partial input: normalize separators for backend matching
  if (/^[+\d][\d\s()\-]{5,}$/.test(trimmed)) return compact
  return trimmed
}

function useOutsideClose(
  open: boolean,
  refs: Array<React.RefObject<HTMLElement | null>>,
  onClose: () => void,
) {
  useEffect(() => {
    if (!open) return

    function onPointerDown(event: MouseEvent) {
      const target = event.target as Node
      const inside = refs.some((ref) => ref.current?.contains(target))
      if (!inside) onClose()
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }

    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open, onClose, refs])
}

function useAnchoredMenu(
  open: boolean,
  anchorRef: React.RefObject<HTMLElement | null>,
  menuRef: React.RefObject<HTMLElement | null>,
  options?: { minWidth?: number; matchAnchorWidth?: boolean; offset?: number },
) {
  const [position, setPosition] = useState<MenuPosition | null>(null)
  const minWidth = options?.minWidth ?? 0
  const matchAnchorWidth = options?.matchAnchorWidth ?? false
  const offset = options?.offset ?? 4

  const updatePosition = useCallback(() => {
    const anchor = anchorRef.current
    if (!anchor) return
    const rect = anchor.getBoundingClientRect()
    const viewportPadding = 8
    const width = matchAnchorWidth ? rect.width : Math.max(rect.width, minWidth)
    const measuredHeight = menuRef.current?.offsetHeight ?? 280
    const spaceBelow = window.innerHeight - rect.bottom - viewportPadding
    const spaceAbove = rect.top - viewportPadding
    const placement: 'bottom' | 'top' =
      spaceBelow < Math.min(measuredHeight, 180) && spaceAbove > spaceBelow ? 'top' : 'bottom'
    const maxHeight = Math.max(120, (placement === 'bottom' ? spaceBelow : spaceAbove) - offset)
    const unclampedLeft = matchAnchorWidth ? rect.left : rect.left + rect.width / 2 - width / 2
    const left = Math.min(
      Math.max(viewportPadding, unclampedLeft),
      Math.max(viewportPadding, window.innerWidth - width - viewportPadding),
    )
    const top = placement === 'bottom' ? rect.bottom + offset : rect.top - offset

    setPosition({ top, left, width, maxHeight, placement })
  }, [anchorRef, menuRef, matchAnchorWidth, minWidth, offset])

  useLayoutEffect(() => {
    if (!open) {
      setPosition(null)
      return
    }
    updatePosition()
    const frame = window.requestAnimationFrame(() => updatePosition())
    const handle = () => updatePosition()
    window.addEventListener('resize', handle)
    window.addEventListener('scroll', handle, true)
    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener('resize', handle)
      window.removeEventListener('scroll', handle, true)
    }
  }, [open, updatePosition])

  return position
}

function FilterDropdown({
  label,
  options,
  selected,
  onChange,
}: {
  label: string
  options: { value: string; label: string }[]
  selected: string | null
  onChange: (value: string | null) => void
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useOutsideClose(open, [ref], () => setOpen(false))

  const current = options.find((option) => option.value === selected)

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="flex h-12 w-[140px] items-center justify-center gap-3 rounded-xl border border-[#ECECED] bg-white px-3 text-base text-black"
      >
        <span className="truncate">{current ? current.label : label}</span>
        <Image
          src="/admin-panel-icons/arrow-down.svg"
          width={20}
          height={20}
          alt=""
          className={cn('shrink-0 transition-transform', open && 'rotate-180')}
        />
      </button>
      {open && (
        <div
          role="listbox"
          className="absolute right-0 top-full z-30 mt-1 max-h-72 w-64 overflow-auto rounded-xl border border-[#ECECED] bg-white shadow-xl"
        >
          <button
            type="button"
            onClick={() => {
              onChange(null)
              setOpen(false)
            }}
            className={cn(
              'flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm hover:bg-[#FAFAFA]',
              selected === null && 'font-medium text-[#00B4CC]',
            )}
          >
            <Check size={13} className={cn(selected === null ? 'opacity-100' : 'opacity-0')} />
            {label}
          </button>
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => {
                onChange(option.value)
                setOpen(false)
              }}
              className={cn(
                'flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm hover:bg-[#FAFAFA]',
                selected === option.value && 'font-medium text-[#00B4CC]',
              )}
            >
              <Check size={13} className={cn(selected === option.value ? 'opacity-100' : 'opacity-0')} />
              {option.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function DateFilterDropdown({
  label,
  value,
  onChange,
  customFrom,
  customTo,
  onCustomFromChange,
  onCustomToChange,
  options,
  fromLabel,
  toLabel,
}: {
  label: string
  value: DateFilter
  onChange: (value: DateFilter) => void
  customFrom: string
  customTo: string
  onCustomFromChange: (value: string) => void
  onCustomToChange: (value: string) => void
  options: { value: Exclude<DateFilter, null>; label: string }[]
  fromLabel: string
  toLabel: string
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useOutsideClose(open, [ref], () => setOpen(false))

  const current = options.find((option) => option.value === value)
  const buttonLabel =
    value === 'custom' && (customFrom || customTo)
      ? `${customFrom || '...'} - ${customTo || '...'}`
      : current?.label ?? label

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="flex h-12 min-w-[140px] max-w-[220px] items-center justify-center gap-3 rounded-xl border border-[#ECECED] bg-white px-3 text-base text-black"
      >
        <span className="truncate">{buttonLabel}</span>
        <Image
          src="/admin-panel-icons/arrow-down.svg"
          width={20}
          height={20}
          alt=""
          className={cn('shrink-0 transition-transform', open && 'rotate-180')}
        />
      </button>
      {open && (
        <div
          role="listbox"
          className="absolute right-0 top-full z-30 mt-1 w-72 overflow-hidden rounded-xl border border-[#ECECED] bg-white shadow-xl"
        >
          <button
            type="button"
            onClick={() => {
              onChange(null)
              setOpen(false)
            }}
            className={cn(
              'flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm hover:bg-[#FAFAFA]',
              value === null && 'font-medium text-[#00B4CC]',
            )}
          >
            <Check size={13} className={cn(value === null ? 'opacity-100' : 'opacity-0')} />
            {label}
          </button>
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => {
                onChange(option.value)
                if (option.value !== 'custom') setOpen(false)
              }}
              className={cn(
                'flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm hover:bg-[#FAFAFA]',
                value === option.value && 'font-medium text-[#00B4CC]',
              )}
            >
              <Check size={13} className={cn(value === option.value ? 'opacity-100' : 'opacity-0')} />
              {option.label}
            </button>
          ))}
          {value === 'custom' ? (
            <div className="border-t border-[#ECECED] px-4 py-3">
              <div className="grid gap-3">
                <label className="grid gap-1 text-xs font-medium text-[#667085]">
                  <span>{fromLabel}</span>
                  <input
                    type="date"
                    value={customFrom}
                    max={customTo || undefined}
                    onChange={(event) => onCustomFromChange(event.target.value)}
                    className="h-10 rounded-lg border border-[#ECECED] px-3 text-sm text-black outline-none focus:border-[#00B4CC]"
                  />
                </label>
                <label className="grid gap-1 text-xs font-medium text-[#667085]">
                  <span>{toLabel}</span>
                  <input
                    type="date"
                    value={customTo}
                    min={customFrom || undefined}
                    onChange={(event) => onCustomToChange(event.target.value)}
                    className="h-10 rounded-lg border border-[#ECECED] px-3 text-sm text-black outline-none focus:border-[#00B4CC]"
                  />
                </label>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  )
}

function statusLabel(status: PartnerLeadStatus, copy: ReturnType<typeof useT>['partnerApplications']) {
  if (status === 'NEW') return copy.statusNew
  if (status === 'CONTACTED_WAITING') return copy.statusContactedWaiting
  if (status === 'REJECTED') return copy.statusRejected
  if (status === 'AWAITING_DETAILS') return copy.statusAwaitingDetails
  if (status === 'APPROVED') return copy.statusApproved
  return copy.statusContractSigned
}

function StatusBadge({
  status,
  label,
  onSelect,
}: {
  status: PartnerLeadStatus
  label: string
  onSelect: (next: PartnerLeadStatus) => void
}) {
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const t = useT()
  const close = useCallback(() => setOpen(false), [])
  const position = useAnchoredMenu(open, triggerRef, menuRef, { minWidth: 256 })

  useOutsideClose(open, [triggerRef, menuRef], close)

  const menu =
    open && position && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={menuRef}
            role="listbox"
            style={{
              position: 'fixed',
              top: position.placement === 'bottom' ? position.top : undefined,
              bottom:
                position.placement === 'top' ? window.innerHeight - position.top : undefined,
              left: position.left,
              width: position.width,
              maxHeight: position.maxHeight,
            }}
            className="z-[1000] overflow-auto rounded-xl border border-[#ECECED] bg-white py-1 shadow-xl"
          >
            {STATUSES.map((item) => (
              <button
                key={item}
                type="button"
                role="option"
                aria-selected={item === status}
                onClick={() => {
                  onSelect(item)
                  close()
                }}
                className={cn(
                  'flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-[#FAFAFA]',
                  item === status && 'bg-[#F8FAFA]',
                )}
              >
                <span className={cn('size-2 shrink-0 rounded-full', STATUS_STYLES[item])} />
                <span className="min-w-0 flex-1">{statusLabel(item, t.partnerApplications)}</span>
                {item === status ? <Check size={14} className="shrink-0 text-[#00B4CC]" /> : null}
              </button>
            ))}
          </div>,
          document.body,
        )
      : null

  return (
    <div className="flex justify-center">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          'inline-flex h-[26px] max-w-full items-center gap-1 rounded-[20px] px-3 py-1 text-xs font-medium text-white',
          STATUS_STYLES[status],
        )}
      >
        <span className="size-1.5 shrink-0 rounded-full bg-white" />
        <span className="truncate">{label}</span>
      </button>
      {menu}
    </div>
  )
}

function AssigneeCell({
  lead,
  people,
  onAssign,
  onUnassign,
}: {
  lead: PartnerLead
  people: { id: number; name: string }[]
  onAssign: (id: number, name: string) => void
  onUnassign: () => void
}) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const close = useCallback(() => setOpen(false), [])
  const position = useAnchoredMenu(open, triggerRef, menuRef, { minWidth: 224 })

  useOutsideClose(open, [triggerRef, menuRef], close)

  const selectedName = lead.assigneeName?.trim() || t.partnerApplications.unassigned

  const menu =
    open && position && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={menuRef}
            role="listbox"
            style={{
              position: 'fixed',
              top: position.placement === 'bottom' ? position.top : undefined,
              bottom:
                position.placement === 'top' ? window.innerHeight - position.top : undefined,
              left: position.left,
              width: position.width,
              maxHeight: position.maxHeight,
            }}
            className="z-[1000] overflow-auto rounded-xl border border-[#ECECED] bg-white py-1 shadow-xl"
          >
            <button
              type="button"
              role="option"
              aria-selected={!lead.assigneeUserId}
              onClick={() => {
                onUnassign()
                close()
              }}
              className={cn(
                'flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-[#FAFAFA]',
                !lead.assigneeUserId && 'bg-[#F8FAFA]',
              )}
            >
              <span className="min-w-0 flex-1">{t.partnerApplications.unassigned}</span>
              {!lead.assigneeUserId ? <Check size={14} className="shrink-0 text-[#00B4CC]" /> : null}
            </button>
            {people.map((person) => {
              const selected = lead.assigneeUserId === person.id
              return (
                <button
                  key={person.id}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    onAssign(person.id, person.name)
                    close()
                  }}
                  className={cn(
                    'flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-[#FAFAFA]',
                    selected && 'bg-[#F8FAFA]',
                  )}
                >
                  <span className="min-w-0 flex-1 truncate">{person.name}</span>
                  {selected ? <Check size={14} className="shrink-0 text-[#00B4CC]" /> : null}
                </button>
              )
            })}
          </div>,
          document.body,
        )
      : null

  return (
    <div className="flex w-full justify-center">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          'w-full truncate px-2 text-center text-base hover:text-[#00B4CC]',
          lead.assigneeName?.trim() ? 'text-black' : 'text-[#667085]',
        )}
        title={selectedName}
      >
        {selectedName}
      </button>
      {menu}
    </div>
  )
}


export function PartnerApplicationsList() {
  const t = useT()
  const copy = t.partnerApplications
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [status, setStatus] = useState<PartnerLeadStatus | null>(null)
  const [activity, setActivity] = useState<string | null>(null)
  const [assignee, setAssignee] = useState<string | null>(null)
  const [dateFilter, setDateFilter] = useState<DateFilter>(null)
  const [customFrom, setCustomFrom] = useState('')
  const [customTo, setCustomTo] = useState('')
  const [page, setPage] = useState(1)

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 350)
    return () => window.clearTimeout(timer)
  }, [search])

  useEffect(() => {
    setPage(1)
  }, [debouncedSearch, status, activity, assignee, dateFilter, customFrom, customTo])

  const range = useMemo(
    () => dateRange(dateFilter, customFrom, customTo),
    [dateFilter, customFrom, customTo],
  )
  const normalizedSearch = useMemo(() => normalizeSearch(debouncedSearch), [debouncedSearch])

  const leadsQuery = usePartnerLeadsQuery({
    page: page - 1,
    size: PAGE_SIZE,
    search: normalizedSearch,
    status: status ?? undefined,
    activity: activity ?? undefined,
    assignee: assignee ?? undefined,
    from: range.from,
    to: range.to,
  })
  const filtersQuery = usePartnerLeadFiltersQuery()
  const staffQuery = useCustomersQuery({ page: 0, size: 100, roles: ['ROLE_ADMIN', 'ROLE_FITNEST_STAFF'] })
  const updateMutation = useUpdatePartnerLeadMutation()

  const leads = leadsQuery.data?.items ?? []
  const total = leadsQuery.data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  const people = useMemo(() => {
    const fromStaff = (staffQuery.data?.items ?? [])
      .map((person) => ({
        id: person.id,
        name: person.fullName?.trim() || person.email || String(person.id),
      }))
      .filter((person) => person.name)
    const seen = new Set(fromStaff.map((person) => person.id))
    for (const option of filtersQuery.data?.assignees ?? []) {
      if (!seen.has(option.id)) {
        fromStaff.push({ id: option.id, name: option.name })
        seen.add(option.id)
      }
    }
    return fromStaff
  }, [staffQuery.data?.items, filtersQuery.data?.assignees])

  function updateLead(id: number, body: Parameters<typeof updateMutation.mutate>[0]['body']) {
    updateMutation.mutate({ id, body })
  }

  const statusOptions = useMemo(
    () => STATUSES.map((value) => ({ value, label: statusLabel(value, copy) })),
    [copy],
  )

  const activityOptions = useMemo(
    () => (filtersQuery.data?.activities ?? []).map((item) => ({ value: item.value, label: item.label })),
    [filtersQuery.data?.activities],
  )

  const assigneeOptions = useMemo(
    () => (filtersQuery.data?.assignees ?? []).map((item) => ({ value: item.name, label: item.name })),
    [filtersQuery.data?.assignees],
  )

  const dateOptions = useMemo(
    () => [
      { value: 'today' as const, label: copy.dateToday },
      { value: '7' as const, label: copy.date7 },
      { value: '30' as const, label: copy.date30 },
      { value: 'custom' as const, label: copy.dateCustom },
    ],
    [copy.dateToday, copy.date7, copy.date30, copy.dateCustom],
  )

  const hasActiveFilters = Boolean(
    debouncedSearch || status || activity || assignee || dateFilter,
  )

  const clearFilters = () => {
    setSearch('')
    setDebouncedSearch('')
    setStatus(null)
    setActivity(null)
    setAssignee(null)
    setDateFilter(null)
    setCustomFrom('')
    setCustomTo('')
    setPage(1)
  }

  const pages = useMemo(() => {
    if (totalPages <= 4) return Array.from({ length: totalPages }, (_, index) => index + 1)
    const start = Math.min(Math.max(page - 1, 1), Math.max(totalPages - 3, 1))
    return Array.from({ length: 4 }, (_, index) => start + index).filter((value) => value <= totalPages)
  }, [page, totalPages])

  const columns: AdminDataTableColumn<PartnerLead>[] = useMemo(
    () => [
      {
        id: 'id',
        label: copy.colId,
        defaultWidth: 88,
        minWidth: 72,
        maxWidth: 120,
        render: (lead) => <span className="block truncate text-center tabular-nums">{padId(lead.id)}</span>,
      },
      {
        id: 'created',
        label: copy.colCreated,
        defaultWidth: 124,
        minWidth: 112,
        maxWidth: 150,
        render: (lead) => <span className="block truncate text-center">{formatDate(lead.createdAt)}</span>,
      },
      {
        id: 'gym',
        label: copy.colGym,
        defaultWidth: 170,
        minWidth: 140,
        maxWidth: 260,
        flex: true,
        render: (lead) => (
          <span className="block truncate" title={lead.gymName}>
            {lead.gymName}
          </span>
        ),
      },
      {
        id: 'contact',
        label: copy.colContact,
        defaultWidth: 170,
        minWidth: 140,
        maxWidth: 240,
        render: (lead) => (
          <span className="block truncate" title={lead.contactName}>
            {lead.contactName}
          </span>
        ),
      },
      {
        id: 'phone',
        label: copy.colPhone,
        defaultWidth: 168,
        minWidth: 156,
        maxWidth: 200,
        render: (lead) => {
          const phone = formatAzPhone(lead.phone)
          return (
            <span className="block whitespace-nowrap" title={phone}>
              {phone}
            </span>
          )
        },
      },
      {
        id: 'email',
        label: copy.colEmail,
        defaultWidth: 210,
        minWidth: 170,
        maxWidth: 300,
        render: (lead) => (
          <span className="block truncate" title={lead.email || ''}>
            {lead.email || '-'}
          </span>
        ),
      },
      {
        id: 'activity',
        label: copy.colActivity,
        defaultWidth: 150,
        minWidth: 120,
        maxWidth: 220,
        render: (lead) => (
          <span className="block truncate" title={lead.activity}>
            {lead.activity}
          </span>
        ),
      },
      {
        id: 'status',
        label: copy.colStatus,
        defaultWidth: 190,
        minWidth: 170,
        maxWidth: 240,
        render: (lead) => (
          <div onClick={(e) => e.stopPropagation()}>
            <StatusBadge
              status={lead.status}
              label={statusLabel(lead.status, copy)}
              onSelect={(next) => {
                if (next !== lead.status) updateLead(lead.id, { status: next })
              }}
            />
          </div>
        ),
      },
      {
        id: 'assignee',
        label: copy.colAssignee,
        defaultWidth: 170,
        minWidth: 150,
        maxWidth: 240,
        render: (lead) => (
          <div onClick={(e) => e.stopPropagation()}>
            <AssigneeCell
              lead={lead}
              people={people}
              onAssign={(id, name) => updateLead(lead.id, { assigneeUserId: id, assigneeName: name })}
              onUnassign={() => updateLead(lead.id, { unassign: true })}
            />
          </div>
        ),
      },
      {
        id: 'lastContact',
        label: copy.colLastContact,
        defaultWidth: 124,
        minWidth: 112,
        maxWidth: 150,
        render: (lead) => <span className="block truncate text-center">{formatDate(lead.lastContactAt)}</span>,
      },
    ],
    [copy, people],
  )

  return (
    <div className="flex w-full flex-col gap-10">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold leading-7 text-[#101828]">{copy.title}</h1>
        <p className="text-base font-light leading-6 text-[#101828]">{copy.subtitle}</p>
      </div>

      <div className="flex flex-col gap-6">
        <div className="flex flex-col flex-wrap gap-4 xl:flex-row xl:items-start xl:justify-between">
          <div className="flex h-12 min-w-[240px] max-w-[420px] flex-1 items-center gap-3 rounded-xl border border-[#ECECED] bg-white px-5">
            <Image src="/admin-panel-icons/search-normal.svg" width={24} height={24} alt="" className="shrink-0" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={copy.searchPlaceholder}
              aria-label={copy.searchPlaceholder}
              className="h-full w-full bg-transparent text-sm text-black outline-none placeholder:text-[#94979C]"
            />
          </div>

          <div className="flex flex-wrap gap-3">
            <FilterDropdown
              label={copy.filterStatus}
              selected={status}
              onChange={(value) => setStatus((value as PartnerLeadStatus | null) ?? null)}
              options={statusOptions}
            />
            <FilterDropdown
              label={copy.filterActivity}
              selected={activity}
              onChange={setActivity}
              options={activityOptions}
            />
            <FilterDropdown
              label={copy.filterAssignee}
              selected={assignee}
              onChange={setAssignee}
              options={assigneeOptions}
            />
            <DateFilterDropdown
              label={copy.filterDate}
              value={dateFilter}
              onChange={setDateFilter}
              customFrom={customFrom}
              customTo={customTo}
              onCustomFromChange={setCustomFrom}
              onCustomToChange={setCustomTo}
              options={dateOptions}
              fromLabel={copy.dateFrom}
              toLabel={copy.dateTo}
            />
          </div>
        </div>

        {leadsQuery.isError ? <p className="text-sm text-red-600">{copy.error}</p> : null}
        <AdminDataTable<PartnerLead>
          storageKey="partner-applications"
          columns={columns}
          rows={leads}
          getRowId={(lead) => lead.id}
          isLoading={leadsQuery.isLoading}
          emptyTitle={hasActiveFilters ? copy.emptyFiltered : copy.empty}
          emptyDescription={hasActiveFilters ? copy.emptyFilteredDesc : copy.emptyDesc}
        />

        {!leadsQuery.isLoading && !leadsQuery.isError && leads.length === 0 && hasActiveFilters ? (
          <div className="-mt-2 flex justify-center">
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex h-10 items-center rounded-lg border border-[#ECECED] bg-white px-4 text-sm font-medium text-[#0B4F6C] hover:bg-[#FAFAFA]"
            >
              {copy.clearFilters}
            </button>
          </div>
        ) : null}

        {!leadsQuery.isLoading && !leadsQuery.isError && total > 0 ? (
          <div className="flex items-center justify-end gap-4">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              className="flex size-10 items-center justify-center rounded-full border border-[#ECECED] bg-white text-[#667085] disabled:cursor-not-allowed disabled:opacity-40"
              aria-label="Previous page"
            >
              <Image src="/admin-panel-icons/arrow-left.svg" width={18} height={18} alt="" />
            </button>
            <div className="flex items-start gap-1">
              {pages.map((pageNumber) => (
                <button
                  key={pageNumber}
                  type="button"
                  onClick={() => setPage(pageNumber)}
                  className={cn(
                    'flex size-10 items-center justify-center rounded-lg text-sm font-medium',
                    pageNumber === page ? 'bg-[#F3FAFB] text-[#0B4F6C]' : 'text-[#667085] hover:bg-[#FAFAFA]',
                  )}
                >
                  {pageNumber}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
              className="flex size-10 items-center justify-center rounded-full border border-[#ECECED] bg-white text-[#667085] disabled:cursor-not-allowed disabled:opacity-40"
              aria-label="Next page"
            >
              <Image src="/admin-panel-icons/arrow-right.svg" width={18} height={18} alt="" />
            </button>
          </div>
        ) : null}
      </div>

      {updateMutation.isError ? <p className="text-sm text-[#C53434]">{copy.updateError}</p> : null}
    </div>
  )
}

