'use client'

import { useDebouncedValue } from '@/lib/hooks/use-debounced-value'
import { ListSearch } from '@/components/ui/list-toolbar'
import { TablePagination } from '@/components/ui/table-pagination'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown, Search, UserCheck } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { toast } from 'sonner'
import { Customer } from '@/components/dashboard/lists/list-page'
import { cn } from '@/lib/utils'
import { statusBadgeClass, STATUS_DOT, type StatusTone } from '@/components/ui/status-badge'
import { useT } from '@/lib/i18n'
import { useCustomersQuery } from '@/modules/customers'
import {
  getPartnerLeads,
  updatePartnerLead,
  usePartnerLeadFiltersQuery,
  usePartnerLeadsQuery,
  useUpdatePartnerLeadMutation,
  type PartnerLead,
  type PartnerLeadStatus,
} from '@/modules/partner-applications'
import { AdminDataTable, type AdminDataTableColumn } from '@/components/ui/admin-data-table'

/** The API serves at most this many leads per request. */
const FETCH_SIZE = 50
const PER_PAGE_OPTIONS = [10, 20, 50]

const STATUS_TONE: Record<PartnerLeadStatus, StatusTone> = {
  NEW: 'info',
  CONTACTED_WAITING: 'violet',
  REJECTED: 'neutral',
  AWAITING_DETAILS: 'warning',
  APPROVED: 'success',
  CONTRACT_SIGNED: 'brand',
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
        className="fn-select justify-between w-[140px]"
      >
        <span className="truncate">{current ? current.label : label}</span>
        <ChevronDown size={14} className="shrink-0" />
      </button>
      {open && (
        <div
          role="listbox"
          className="fn-menu is-right right-0 w-64"
        >
          <button
            type="button"
            onClick={() => {
              onChange(null)
              setOpen(false)
            }}
            role="option"
              aria-selected={selected === null}
              className="fn-menu-item"
          >
            <Check size={14} className={cn('fn-menu-check', !(selected === null) && 'opacity-0')} />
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
              role="option"
              aria-selected={selected === option.value}
              className="fn-menu-item"
            >
              <Check size={14} className={cn('fn-menu-check', !(selected === option.value) && 'opacity-0')} />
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
        className="fn-select justify-between min-w-[140px] max-w-[220px]"
      >
        <span className="truncate">{buttonLabel}</span>
        <ChevronDown size={14} className="shrink-0" />
      </button>
      {open && (
        <div
          role="listbox"
          className="fn-menu is-right right-0 w-72"
        >
          <button
            type="button"
            onClick={() => {
              onChange(null)
              setOpen(false)
            }}
            role="option"
              aria-selected={value === null}
              className="fn-menu-item"
          >
            <Check size={14} className={cn('fn-menu-check', !(value === null) && 'opacity-0')} />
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
              role="option"
              aria-selected={value === option.value}
              className="fn-menu-item"
            >
              <Check size={14} className={cn('fn-menu-check', !(value === option.value) && 'opacity-0')} />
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

function LeadStatusBadge({ status, label }: { status: PartnerLeadStatus; label: string }) {
  return (
    <div className="flex justify-center">
      <span className={statusBadgeClass(STATUS_TONE[status])} title={label}>
        <span className="truncate">{label}</span>
      </span>
    </div>
  )
}

type Person = { id: number; name: string }

/** The platform admins to pick from, opened under `triggerRef`; "Təyin edilməyib" first. */
function PeopleMenu({
  open,
  triggerRef,
  people,
  selectedId,
  onPick,
  onClose,
}: {
  open: boolean
  triggerRef: React.RefObject<HTMLButtonElement | null>
  people: Person[]
  selectedId: number | null | undefined
  onPick: (person: Person | null) => void
  onClose: () => void
}) {
  const menuRef = useRef<HTMLDivElement>(null)
  const position = useAnchoredMenu(open, triggerRef as React.RefObject<HTMLButtonElement>, menuRef, { minWidth: 224 })
  useOutsideClose(open, [triggerRef as React.RefObject<HTMLButtonElement>, menuRef], onClose)
  if (!open || !position || typeof document === 'undefined') return null

  const item = (key: string | number, person: Person | null, selected: boolean, pick: () => void) => (
    <PersonOption key={key} person={person} selected={selected} onClick={() => { pick(); onClose() }} />
  )

  return createPortal(
    <div
      ref={menuRef}
      role="listbox"
      style={{
        position: 'fixed',
        top: position.placement === 'bottom' ? position.top : undefined,
        bottom: position.placement === 'top' ? window.innerHeight - position.top : undefined,
        left: position.left,
        width: position.width,
        maxHeight: position.maxHeight,
      }}
      className="z-[1000] overflow-auto rounded-xl border border-[#ECECED] bg-white py-1 shadow-xl"
    >
      {item('none', null, !selectedId, () => onPick(null))}
      {people.map((person) => item(person.id, person, selectedId === person.id, () => onPick(person)))}
    </div>,
    document.body,
  )
}

/** "Kamal Paşayev" -> "KP". */
function initials(name: string): string {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toLocaleUpperCase('az') ?? '').join('') || '?'
}

/** One admin to pick: initials tile, name and id; `null` is "Təyin olunmayıb". */
function PersonOption({ person, selected, onClick, disabled }: { person: Person | null; selected: boolean; onClick: () => void; disabled?: boolean }) {
  const t = useT()
  return (
    <button
      type="button"
      role="option"
      aria-selected={selected}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm transition-colors hover:bg-[#00b4cc]/[0.06] disabled:opacity-60',
        selected && 'bg-[#00b4cc]/[0.08]',
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'flex size-8 shrink-0 items-center justify-center rounded-[6px] text-xs font-semibold',
          person ? 'bg-[#00b4cc]/12 text-[#008799]' : 'bg-[#f1f5f9] text-[#94a3b8]',
        )}
      >
        {person ? initials(person.name) : '—'}
      </span>
      <span className="min-w-0 flex-1 leading-tight">
        <span className={cn('block truncate', !person && 'text-[#667085]')}>{person ? person.name : t.partnerApplications.unassigned}</span>
        {person ? <span className="mt-0.5 block text-xs tabular-nums text-[#667085]">ID {person.id}</span> : null}
      </span>
      {selected ? <Check size={16} className="shrink-0 text-[#00B4CC]" /> : null}
    </button>
  )
}

/** The responsible admin as a link to their profile; it is changed in the application's window. */
function AssigneeCell({ lead }: { lead: PartnerLead }) {
  const t = useT()
  const name = lead.assigneeName?.trim()
  return lead.assigneeUserId && name ? (
    <Customer id={lead.assigneeUserId} name={name} href={`/admins/${lead.assigneeUserId}`} title="Profilə keç" />
  ) : (
    <span className="text-[#667085]">{t.partnerApplications.unassigned}</span>
  )
}

/** An application in full; status and responsible admin are changed here, each click saves. */
function LeadDetail({
  lead,
  people,
  saving,
  onUpdate,
  onClose,
}: {
  lead: PartnerLead
  people: Person[]
  saving: boolean
  onUpdate: (body: Parameters<typeof updatePartnerLead>[1]) => void
  onClose: () => void
}) {
  const t = useT()
  const copy = t.partnerApplications
  const [query, setQuery] = useState('')
  const q = query.trim().toLocaleLowerCase('az')
  const shown = q ? people.filter((p) => p.name.toLocaleLowerCase('az').includes(q) || String(p.id).includes(q)) : people
  const facts: [string, string][] = [
    [copy.colContact, lead.contactName || '—'],
    [copy.colPhone, formatAzPhone(lead.phone)],
    [copy.colEmail, lead.email || '—'],
    [copy.colActivity, lead.activity || '—'],
    [copy.colCreated, formatDate(lead.createdAt)],
    [copy.colLastContact, formatDate(lead.lastContactAt)],
  ]

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent className="gap-0 overflow-hidden rounded-[12px] p-0 sm:max-w-[560px]">
        <DialogHeader className="gap-1 border-b border-[#eef1f4] px-5 pt-5 pb-4 text-left">
          <span className="text-[12.5px] tabular-nums text-[#64748b]">Müraciət #{padId(lead.id)}</span>
          <DialogTitle className="text-[20px] leading-7 font-semibold text-[#14234b]">{lead.gymName}</DialogTitle>
        </DialogHeader>

        <div className="max-h-[70vh] overflow-y-auto">
          <dl className="grid grid-cols-2 gap-x-5 gap-y-3 border-b border-[#eef1f4] px-5 py-4">
            {facts.map(([k, v]) => (
              <div key={k} className="min-w-0">
                <dt className="text-[12.5px] text-[#64748b]">{k}</dt>
                <dd className="truncate text-sm text-[#0f172a]" title={v}>{v}</dd>
              </div>
            ))}
          </dl>

          <section className="border-b border-[#eef1f4] px-5 py-4">
            <h3 className="mb-2.5 text-[13px] font-semibold text-[#14234b]">{copy.colStatus}</h3>
            <div role="radiogroup" aria-label={copy.colStatus} className="flex flex-wrap gap-2">
              {STATUSES.map((item) => {
                const on = item === lead.status
                return (
                  <button
                    key={item}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    disabled={saving}
                    onClick={() => { if (!on) onUpdate({ status: item }) }}
                    className={cn(
                      'inline-flex h-8 items-center gap-2 rounded-full border px-3 text-[13px] transition-colors disabled:opacity-60',
                      on ? 'border-[#00B4CC] bg-[#00b4cc]/[0.08] font-medium text-[#0f172a]' : 'border-[#ECECED] text-[#475467] hover:border-[#cbd5e1]',
                    )}
                  >
                    <span className={cn('size-2 shrink-0 rounded-[2px]', STATUS_DOT[STATUS_TONE[item]])} />
                    {statusLabel(item, copy)}
                    {on ? <Check size={14} className="text-[#00B4CC]" /> : null}
                  </button>
                )
              })}
            </div>
          </section>

          <section className="px-5 py-4">
            <h3 className="mb-2.5 text-[13px] font-semibold text-[#14234b]">{copy.colAssignee}</h3>
            <div className="overflow-hidden rounded-[10px] border border-[#ECECED]">
              {people.length > 6 ? (
                <label className="flex items-center gap-2 border-b border-[#ECECED] px-3">
                  <Search size={15} className="shrink-0 text-[#94a3b8]" />
                  <input
                    value={query}
                    maxLength={100}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Ad və ya ID üzrə axtar"
                    aria-label="Admin axtar"
                    className="h-10 w-full bg-transparent text-sm outline-none placeholder:text-[#94979C]"
                  />
                </label>
              ) : null}
              <div role="listbox" aria-label={copy.colAssignee} className="max-h-[260px] overflow-y-auto py-1">
                {!q ? (
                  <PersonOption person={null} selected={!lead.assigneeUserId} disabled={saving} onClick={() => { if (lead.assigneeUserId) onUpdate({ unassign: true }) }} />
                ) : null}
                {shown.map((person) => (
                  <PersonOption
                    key={person.id}
                    person={person}
                    selected={lead.assigneeUserId === person.id}
                    disabled={saving}
                    onClick={() => { if (lead.assigneeUserId !== person.id) onUpdate({ assigneeUserId: person.id, assigneeName: person.name }) }}
                  />
                ))}
                {shown.length === 0 ? <p className="px-3 py-3 text-sm text-[#667085]">Admin tapılmadı</p> : null}
              </div>
            </div>
          </section>
        </div>
      </DialogContent>
    </Dialog>
  )
}

/** Selection bar action: give every selected lead to one admin. */
function BulkAssign({ people, disabled, onPick }: { people: Person[]; disabled: boolean; onPick: (person: Person | null) => void }) {
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const close = useCallback(() => setOpen(false), [])
  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#00B4CC] bg-white px-3 text-sm font-medium text-[#00A3B8] hover:bg-[#00b4cc]/[0.07] disabled:opacity-50"
      >
        <UserCheck size={16} />
        Məsul şəxs təyin et
      </button>
      <PeopleMenu open={open} triggerRef={triggerRef} people={people} selectedId={undefined} onPick={onPick} onClose={close} />
    </>
  )
}


export function PartnerApplicationsList() {
  const t = useT()
  const copy = t.partnerApplications
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<PartnerLeadStatus | null>(null)
  const [activity, setActivity] = useState<string | null>(null)
  const [assignee, setAssignee] = useState<string | null>(null)
  const [dateFilter, setDateFilter] = useState<DateFilter>(null)
  const [customFrom, setCustomFrom] = useState('')
  const [customTo, setCustomTo] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [isSelectingAll, setIsSelectingAll] = useState(false)
  const [isAssigning, setIsAssigning] = useState(false)
  const [openLeadId, setOpenLeadId] = useState<number | null>(null)

  const debouncedSearch = useDebouncedValue(search.trim())

  useEffect(() => {
    setPage(1)
    setSelected(new Set())
  }, [debouncedSearch, status, activity, assignee, dateFilter, customFrom, customTo])

  const range = useMemo(
    () => dateRange(dateFilter, customFrom, customTo),
    [dateFilter, customFrom, customTo],
  )
  const normalizedSearch = useMemo(() => normalizeSearch(debouncedSearch), [debouncedSearch])

  const leadsQuery = usePartnerLeadsQuery({
    page: page - 1,
    size: pageSize,
    search: normalizedSearch,
    status: status ?? undefined,
    activity: activity ?? undefined,
    assignee: assignee ?? undefined,
    from: range.from,
    to: range.to,
  })
  const filtersQuery = usePartnerLeadFiltersQuery()
  // Only platform admins can be responsible for an application.
  const staffQuery = useCustomersQuery({ page: 0, size: 100, roles: ['ROLE_ADMIN'] })
  const updateMutation = useUpdatePartnerLeadMutation()

  const leads = leadsQuery.data?.items ?? []
  const total = leadsQuery.data?.total ?? 0

  const people = useMemo<Person[]>(
    () =>
      (staffQuery.data?.items ?? [])
        .map((person) => ({ id: person.id, name: person.fullName?.trim() || person.email?.trim() || `Admin ${person.id}` }))
        .sort((a, b) => a.name.localeCompare(b.name, 'az')),
    [staffQuery.data?.items],
  )

  // The open window reads the row from the list, so it shows the saved value once the list refetches.
  const openLead = leads.find((lead) => lead.id === openLeadId) ?? null

  const allOnPage = leads.length > 0 && leads.every((lead) => selected.has(lead.id))
  const someOnPage = leads.some((lead) => selected.has(lead.id))

  /** Every lead matching the filters, page by page (the API caps a page at FETCH_SIZE). */
  async function fetchAllIds(): Promise<number[]> {
    const params = {
      search: normalizedSearch,
      status: status ?? undefined,
      activity: activity ?? undefined,
      assignee: assignee ?? undefined,
      from: range.from,
      to: range.to,
    }
    const first = await getPartnerLeads({ ...params, page: 0, size: FETCH_SIZE })
    const pages = Math.ceil(first.total / FETCH_SIZE)
    const rest = await Promise.all(
      Array.from({ length: Math.max(pages - 1, 0) }, (_, k) => getPartnerLeads({ ...params, page: k + 1, size: FETCH_SIZE })),
    )
    return [first, ...rest].flatMap((res) => res.items.map((lead) => lead.id))
  }

  async function toggleAll() {
    if (allOnPage) {
      setSelected(new Set())
      return
    }
    setIsSelectingAll(true)
    try {
      setSelected(new Set(await fetchAllIds()))
    } catch {
      toast.error('Müraciətlər seçilə bilmədi')
    } finally {
      setIsSelectingAll(false)
    }
  }

  function toggleOne(id: number) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  async function assignSelected(person: Person | null) {
    const ids = [...selected]
    const body = person ? { assigneeUserId: person.id, assigneeName: person.name } : { unassign: true }
    setIsAssigning(true)
    let failed = 0
    // Five at a time, so a big selection does not flood the API.
    for (let k = 0; k < ids.length; k += 5) {
      const results = await Promise.allSettled(ids.slice(k, k + 5).map((id) => updateMutation.mutateAsync({ id, body })))
      failed += results.filter((res) => res.status === 'rejected').length
    }
    setIsAssigning(false)
    if (failed) toast.error(`${failed} müraciət yenilənmədi`)
    else {
      toast.success(`${ids.length} müraciət yeniləndi`)
      setSelected(new Set())
    }
  }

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
    setStatus(null)
    setActivity(null)
    setAssignee(null)
    setDateFilter(null)
    setCustomFrom('')
    setCustomTo('')
    setPage(1)
  }


  const columns: AdminDataTableColumn<PartnerLead>[] = useMemo(
    () => [
      {
        id: 'id',
        label: copy.colId,
        defaultWidth: 104,
        minWidth: 96,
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
        render: (lead) => <LeadStatusBadge status={lead.status} label={statusLabel(lead.status, copy)} />,
      },
      {
        id: 'assignee',
        label: copy.colAssignee,
        defaultWidth: 250,
        minWidth: 200,
        maxWidth: 320,
        render: (lead) => <AssigneeCell lead={lead} />,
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
    [copy],
  )

  return (
    <div className="flex w-full flex-col gap-5">
      <h1 className="text-xl font-bold text-foreground">{copy.title}</h1>

      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center gap-3">
          <ListSearch value={search} onChange={setSearch} placeholder={copy.searchPlaceholder} />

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
          onRowClick={(lead) => setOpenLeadId(lead.id)}
          isLoading={leadsQuery.isLoading}
          emptyTitle={hasActiveFilters ? copy.emptyFiltered : copy.empty}
          emptyDescription={hasActiveFilters ? copy.emptyFilteredDesc : copy.emptyDesc}
          selectedLabel={`${selected.size} müraciət seçildi`}
          selectionActions={<BulkAssign people={people} disabled={isAssigning} onPick={assignSelected} />}
          selection={{
            headerChecked: allOnPage,
            headerIndeterminate: someOnPage && !allOnPage,
            onToggleAll: toggleAll,
            isSelectingAll,
            isRowSelected: (id) => selected.has(Number(id)),
            onToggleRow: (id) => toggleOne(Number(id)),
          }}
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

        {!leadsQuery.isLoading && !leadsQuery.isError ? <TablePagination total={total} page={page} perPage={pageSize} perPageOptions={PER_PAGE_OPTIONS} onChange={setPage} onPerPageChange={(n) => { setPageSize(n); setPage(1) }} /> : null}
      </div>

      {updateMutation.isError ? <p className="text-sm text-[#C53434]">{copy.updateError}</p> : null}

      {openLead ? (
        <LeadDetail
          lead={openLead}
          people={people}
          saving={updateMutation.isPending}
          onUpdate={(body) => updateLead(openLead.id, body)}
          onClose={() => setOpenLeadId(null)}
        />
      ) : null}
    </div>
  )
}

