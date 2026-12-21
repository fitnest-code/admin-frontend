'use client'

import { useCallback, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createPortal } from 'react-dom'
import { ArrowLeft, ArrowRightLeft, ArrowUpRight, Check, ChevronDown, Inbox, UserCheck } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { useT } from '@/lib/i18n'
import { statusBadgeClass, STATUS_DOT } from '@/components/ui/status-badge'
import { TableEmptyState } from '@/components/ui/admin-data-table'
import Link from 'next/link'
import {
  usePartnerLeadQuery,
  useUpdatePartnerLeadMutation,
  type PartnerLead,
  type PartnerLeadEvent,
  type PartnerLeadStatus,
  type PartnerLeadUpdateBody,
} from '@/modules/partner-applications'
import { Card, InfoList } from './partner-detail'
import {
  PeopleMenu,
  STATUSES,
  STATUS_TONE,
  formatAzPhone,
  formatDate,
  initials,
  padId,
  statusLabel,
  useAnchoredMenu,
  useOutsideClose,
  usePlatformAdmins,
  type Person,
} from './partner-applications-list'

const WHEN = new Intl.DateTimeFormat('az-AZ', {
  timeZone: 'Asia/Baku',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

/** "18/12/2026 10:12" in Baku time, like the table's dates. */
function when(iso: string) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  const p = Object.fromEntries(WHEN.formatToParts(d).map((part) => [part.type, part.value]))
  return `${p.day}/${p.month}/${p.year} ${p.hour}:${p.minute}`
}

function isStatus(value: string | null): value is PartnerLeadStatus {
  return value != null && (STATUSES as string[]).includes(value)
}

/** A status as its coloured rectangle. */
function StatusTag({ status, label, className }: { status: PartnerLeadStatus; label: string; className?: string }) {
  return <span className={cn(statusBadgeClass(STATUS_TONE[status]), className)}>{label}</span>
}

/** Field-sized trigger (label above, value inside, chevron) that opens a menu under it. */
function PickerField({ label, children, open, onToggle, disabled, triggerRef }: {
  label: string
  children: React.ReactNode
  open: boolean
  onToggle: () => void
  disabled?: boolean
  triggerRef: React.RefObject<HTMLButtonElement | null>
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[13px] text-[#64748b]">{label}</span>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={label}
        disabled={disabled}
        onClick={onToggle}
        className={cn(
          'flex min-h-[48px] w-full items-center gap-2 rounded-[8px] border border-[rgb(1_23_41/0.1)] bg-white px-3 py-2 text-left transition-[border-color,box-shadow] hover:border-[rgb(1_23_41/0.22)] disabled:opacity-60',
          open && 'border-[#00B4CC] shadow-[0_0_0_3px_rgb(0_180_204/0.12)]',
        )}
      >
        <span className="min-w-0 flex-1">{children}</span>
        <ChevronDown size={16} className={cn('shrink-0 text-[#667085] transition-transform', open && 'rotate-180')} />
      </button>
    </div>
  )
}

function StatusPicker({ lead, disabled, onPick }: { lead: PartnerLead; disabled: boolean; onPick: (status: PartnerLeadStatus) => void }) {
  const t = useT()
  const copy = t.partnerApplications
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const close = useCallback(() => setOpen(false), [])
  const position = useAnchoredMenu(open, triggerRef, menuRef, { minWidth: 260 })
  useOutsideClose(open, [triggerRef, menuRef], close)

  return (
    <>
      <PickerField label={copy.colStatus} open={open} onToggle={() => setOpen((v) => !v)} disabled={disabled} triggerRef={triggerRef}>
        <StatusTag status={lead.status} label={statusLabel(lead.status, copy)} />
      </PickerField>
      {open && position && typeof document !== 'undefined'
        ? createPortal(
            <div
              ref={menuRef}
              role="listbox"
              aria-label={copy.colStatus}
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
              {STATUSES.map((item) => {
                const on = item === lead.status
                return (
                  <button
                    key={item}
                    type="button"
                    role="option"
                    aria-selected={on}
                    onClick={() => {
                      if (!on) onPick(item)
                      close()
                    }}
                    className={cn('flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-[#00b4cc]/[0.06]', on && 'bg-[#00b4cc]/[0.08]')}
                  >
                    <span className="min-w-0 flex-1">
                      <StatusTag status={item} label={statusLabel(item, copy)} />
                    </span>
                    {on ? <Check size={16} className="shrink-0 text-[#00B4CC]" /> : null}
                  </button>
                )
              })}
            </div>,
            document.body,
          )
        : null}
    </>
  )
}

function AssigneePicker({ lead, people, disabled, onPick }: { lead: PartnerLead; people: Person[]; disabled: boolean; onPick: (person: Person | null) => void }) {
  const t = useT()
  const copy = t.partnerApplications
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const close = useCallback(() => setOpen(false), [])
  const name = lead.assigneeName?.trim()

  return (
    <>
      <PickerField label={copy.colAssignee} open={open} onToggle={() => setOpen((v) => !v)} disabled={disabled} triggerRef={triggerRef}>
        {lead.assigneeUserId && name ? (
          <span className="flex items-center gap-2.5">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-[6px] bg-[#00b4cc]/12 text-xs font-semibold text-[#008799]">{initials(name)}</span>
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-sm text-[#0f172a]">{name}</span>
              <span className="mt-0.5 block text-xs tabular-nums text-[#667085]">ID {lead.assigneeUserId}</span>
            </span>
          </span>
        ) : (
          <span className="text-sm text-[#667085]">{copy.unassigned}</span>
        )}
      </PickerField>
      <PeopleMenu open={open} triggerRef={triggerRef} people={people} selectedId={lead.assigneeUserId} onPick={onPick} onClose={close} />
    </>
  )
}

/** One line of the history: who did what, when. */
function HistoryItem({ event, people, last }: { event: PartnerLeadEvent; people: Person[]; last: boolean }) {
  const t = useT()
  const copy = t.partnerApplications
  const actor = event.actorUserId ? people.find((p) => p.id === event.actorUserId)?.name ?? `Admin ${event.actorUserId}` : null
  const who = actor ? <span className="font-medium text-[#14234b]">{actor}</span> : 'Sistem'
  const name = (value: string | null) => (value ? <span className="font-medium text-[#14234b]">{value}</span> : <span className="text-[#94a3b8]">{copy.unassigned}</span>)

  let icon = <Inbox size={14} />
  let text: React.ReactNode = 'Müraciət saytdan daxil oldu'
  if (event.type === 'STATUS') {
    icon = <ArrowRightLeft size={14} />
    text = (
      <span className="inline-flex flex-wrap items-center gap-1.5">
        {who} statusu dəyişdi:
        {isStatus(event.from) ? <StatusTag status={event.from} label={statusLabel(event.from, copy)} /> : null}
        <span className="text-[#94a3b8]">→</span>
        {isStatus(event.to) ? <StatusTag status={event.to} label={statusLabel(event.to, copy)} /> : <span>{event.to}</span>}
      </span>
    )
  } else if (event.type === 'ASSIGNEE') {
    icon = <UserCheck size={14} />
    text = event.to ? (
      event.from ? <span>{who} məsul şəxsi dəyişdi: {name(event.from)} → {name(event.to)}</span> : <span>{who} məsul şəxs təyin etdi: {name(event.to)}</span>
    ) : (
      <span>{who} məsul şəxsi götürdü: {name(event.from)}</span>
    )
  }

  return (
    <li className="relative flex gap-3 pb-5 last:pb-0">
      {!last ? <span aria-hidden="true" className="absolute top-8 bottom-0 left-[13px] w-px bg-[#e6ebf0]" /> : null}
      <span className={cn('relative flex size-7 shrink-0 items-center justify-center rounded-[6px]', event.type === 'CREATED' ? 'bg-[#f1f5f9] text-[#64748b]' : 'bg-[#00b4cc]/12 text-[#008799]')}>{icon}</span>
      <div className="min-w-0 pt-0.5">
        <div className="text-sm leading-6 text-[#475467]">{text}</div>
        <div className="text-xs tabular-nums text-[#94a3b8]">{when(event.at)}</div>
      </div>
    </li>
  )
}

/** A website partner application on its own page: details, status and admin (each change saves) and the history. */
export function PartnerApplicationDetail({ id }: { id: number }) {
  const t = useT()
  const copy = t.partnerApplications
  const router = useRouter()
  const query = usePartnerLeadQuery(id)
  const update = useUpdatePartnerLeadMutation()
  const people = usePlatformAdmins()

  const save = (body: PartnerLeadUpdateBody) =>
    update.mutate({ id, body }, { onSuccess: () => toast.success('Yadda saxlanıldı'), onError: () => toast.error(copy.updateError) })

  const back = (
    <button
      type="button"
      onClick={() => router.push('/partners/applications')}
      aria-label={t.details.goBack}
      title={t.details.goBack}
      className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-[6px] text-[#476c8c] transition-colors hover:bg-[#f4f8fa] hover:text-[#14234b]"
    >
      <ArrowLeft size={18} />
    </button>
  )

  if (query.isLoading) {
    return (
      <div className="flex w-full flex-col gap-5">
        <div className="h-9 w-72 animate-pulse rounded-[6px] bg-[#f1f5f9]" />
        <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
          <div className="h-80 animate-pulse rounded-[12px] bg-[#f1f5f9]" />
          <div className="h-48 animate-pulse rounded-[12px] bg-[#f1f5f9]" />
        </div>
      </div>
    )
  }
  if (query.isError || !query.data) {
    return (
      <div className="flex w-full flex-col gap-5">
        <div className="flex items-center gap-2.5">{back}</div>
        <TableEmptyState title="Müraciət tapılmadı" description="Silinmiş ola bilər və ya keçid səhvdir." className="rounded-[12px] border border-[#ececed] bg-white" />
      </div>
    )
  }

  const { lead, history } = query.data
  const none = <span className="text-[#94a3b8]">—</span>
  const phone = formatAzPhone(lead.phone)

  return (
    <div className="flex w-full flex-col gap-5 pb-12">
      <header className="flex min-w-0 items-center gap-2.5">
        {back}
        <span className="flex size-9 shrink-0 items-center justify-center rounded-[6px] bg-[#00b4cc]/10 text-[13px] font-semibold text-[#00808f]">{initials(lead.gymName)}</span>
        <div className="min-w-0">
          <h1 className="truncate text-lg font-semibold text-[#14234b]" title={lead.gymName}>{lead.gymName}</h1>
          <span className="block text-xs tabular-nums text-[#64748b]">Müraciət #{padId(lead.id)}</span>
        </div>
        <StatusTag status={lead.status} label={statusLabel(lead.status, copy)} className="ml-1" />
      </header>

      <div className="grid items-start gap-5 lg:grid-cols-[1fr_340px]">
        <div className="flex flex-col gap-5">
          <Card title="Müraciət məlumatları">
            <InfoList
              rows={[
                [copy.colGym, lead.gymName],
                [copy.colContact, lead.contactName || none],
                [copy.colPhone, <a key="p" href={`tel:${lead.phone}`} className="tabular-nums hover:text-[#00a3b8] hover:underline">{phone}</a>],
                [copy.colEmail, lead.email ? <a key="e" href={`mailto:${lead.email}`} className="hover:text-[#00a3b8] hover:underline">{lead.email}</a> : none],
                [copy.colActivity, lead.activity || none],
                [copy.colCreated, when(lead.createdAt)],
                [copy.colLastContact, lead.lastContactAt ? formatDate(lead.lastContactAt) : none],
              ]}
            />
          </Card>
          <Card title="Tarixçə">
            <ol className="flex flex-col">
              {history.map((event, i) => (
                <HistoryItem key={`${event.type}-${event.at}-${i}`} event={event} people={people} last={i === history.length - 1} />
              ))}
            </ol>
          </Card>
        </div>

        <Card title="İdarəetmə">
          <StatusPicker lead={lead} disabled={update.isPending} onPick={(status) => save({ status })} />
          <AssigneePicker
            lead={lead}
            people={people}
            disabled={update.isPending}
            onPick={(person) => {
              if (person ? person.id === lead.assigneeUserId : !lead.assigneeUserId) return
              save(person ? { assigneeUserId: person.id, assigneeName: person.name } : { unassign: true })
            }}
          />
          {lead.assigneeUserId ? (
            <Link href={`/admins/${lead.assigneeUserId}`} className="-mt-2 inline-flex w-fit items-center gap-1 text-[13px] font-medium text-[#00a3b8] hover:underline">
              Profilə keç
              <ArrowUpRight size={14} />
            </Link>
          ) : null}
        </Card>
      </div>
    </div>
  )
}
