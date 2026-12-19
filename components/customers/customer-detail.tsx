'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import { ArrowLeft, Ban, Bell, Coins, Mail, MessageSquare, UserCog, Trash2, RefreshCw, ShieldCheck, Wallet } from 'lucide-react'
import { resetDeviceLimit, blockUser, unblockUser } from '@/modules/customers/api/customers.service'
import { cn } from '@/lib/utils'
import { StatusBadge } from '@/components/ui/status-badge'
import type { CustomerProfile } from '@/modules/customers'
import {
  CUSTOMER_STATUS_TONE,
  getCustomerStatusLabel,
  normalizeCustomerStatus,
  type UiCustomerStatus,
} from './list/customer-list-utils'
import { useT } from '@/lib/i18n'
import { PushModal, SmsModal, EmailModal, BlockModal } from './list/customer-message-modals'
import { ChangeRoleModal } from './modals/change-role-modal'
import { ConfirmDeleteSubscriptionModal } from './modals/confirm-delete-subscription-modal'
import { AssignSubscriptionModal } from './modals/assign-subscription-modal'
import { ResetDeviceLimitModal } from './modals/reset-device-limit-modal'
import { ConfirmDeleteUserModal } from './modals/confirm-delete-user-modal'
import { SendCoinModal } from './modals/send-coin-modal'
import { ChangeCoinBalanceModal } from './modals/change-coin-balance-modal'
import { SubscriptionTab } from './tabs/subscription-tab'
import { PaymentsTab } from './tabs/payments-tab'
import { AccessTab } from './tabs/access-tab'
import { useHardDeleteUserMutation } from '@/modules/customers'
import { SuccessAnimationModal } from '@/components/ui/success-animation-modal'
import { toast } from 'sonner'

const CUSTOMER_TABS = [
  { key: 'profile', labelKey: 'tabProfile' },
  { key: 'subscription', labelKey: 'tabSubscription' },
  { key: 'payments', labelKey: 'tabPayments' },
  { key: 'access', labelKey: 'tabAccess' },
] as const

function formatValue(value: string | number | null | undefined, fallback: string, suffix?: string) {
  if (value === null || value === undefined || value === '') return fallback
  return suffix ? `${value} ${suffix}` : String(value)
}

function formatCoinBalance(value: number | null | undefined, fallback: string) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return fallback
  return new Intl.NumberFormat('az-AZ', { maximumFractionDigits: 2 }).format(Number(value))
}

function formatDateTimeClean(val: string | null | undefined, fallback: string) {
  if (!val) return fallback
  try {
    const d = new Date(val)
    if (isNaN(d.getTime())) {
      return val.split('.')[0].replace('T', ' / ')
    }
    const dd = String(d.getDate()).padStart(2, '0')
    const mm = String(d.getMonth() + 1).padStart(2, '0')
    const yy = String(d.getFullYear())
    const hh = String(d.getHours()).padStart(2, '0')
    const min = String(d.getMinutes()).padStart(2, '0')
    return `${dd}.${mm}.${yy}, ${hh}:${min}`
  } catch {
    return val
  }
}

function InfoList({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <dl className="divide-y divide-[#f1f5f9]">
      {rows.map(([label, value]) => (
        <div key={label} className="grid grid-cols-1 gap-1 py-3 first:pt-0 last:pb-0 sm:grid-cols-[180px_1fr] sm:gap-6">
          <dt className="text-[13px] text-[#64748b]">{label.replace(/:\s*$/, '')}</dt>
          <dd className="text-sm leading-6 text-[#0f172a]">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-[12px] border border-[#ececed] bg-white p-4 sm:p-5">
      <h2 className="text-[15px] font-semibold text-[#14234b]">{title}</h2>
      {children}
    </section>
  )
}

function OpsBtn({ icon: Icon, label, onClick, danger }: { icon: React.ElementType; label: string; onClick: () => void; danger?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex h-10 w-full cursor-pointer items-center gap-2.5 rounded-[6px] border px-3 text-left text-[13.5px] font-medium transition-colors',
        danger
          ? 'border-[#f5d0d1] text-[#e5484d] hover:border-[#e5484d] hover:bg-[#e5484d]/[0.04]'
          : 'border-[#e6ebf0] text-[#14234b] hover:border-[#00b4cc] hover:bg-[#00b4cc]/[0.04]',
      )}
    >
      <Icon size={16} className={cn('shrink-0', danger ? 'text-[#e5484d]' : 'text-[#476c8c]')} />
      <span className="truncate">{label}</span>
    </button>
  )
}

export function CustomerDetail({ customer: initialCustomer }: { customer: CustomerProfile }) {
  const router = useRouter()
  const t = useT()
  const [customer, setCustomer] = useState(initialCustomer)
  const [tab, setTab] = useState('profile')
  const [pushOpen, setPushOpen] = useState(false)
  const [smsOpen, setSmsOpen] = useState(false)
  const [emailOpen, setEmailOpen] = useState(false)
  const [roleOpen, setRoleOpen] = useState(false)
  const [deleteSubOpen, setDeleteSubOpen] = useState(false)
  const [assignSubOpen, setAssignSubOpen] = useState(false)
  const [resetDeviceLimitOpen, setResetDeviceLimitOpen] = useState(false)
  const [blockOpen, setBlockOpen] = useState(false)
  const [deleteUserOpen, setDeleteUserOpen] = useState(false)
  const [sendCoinOpen, setSendCoinOpen] = useState(false)
  const [changeCoinBalanceOpen, setChangeCoinBalanceOpen] = useState(false)
  const [modalConfig, setModalConfig] = useState<{ isOpen: boolean; message: string; type: "success" | "error" }>({
    isOpen: false,
    message: "",
    type: "success",
  })

  const deleteUserMutation = useHardDeleteUserMutation()

  function handleResetDeviceLimit() {
    setResetDeviceLimitOpen(true)
  }

  const status = normalizeCustomerStatus(customer.userStatus)
  const initials = `${customer.name?.[0] ?? ''}${customer.surname?.[0] ?? ''}`.toUpperCase()
  const fullName = customer.fullName || [customer.name, customer.surname].filter(Boolean).join(' ') || 'Adsız'

  const none = <span className="text-[#94a3b8]">{t.details.noData}</span>
  const val = (v: string | number | null | undefined, suffix?: string) =>
    v === null || v === undefined || v === '' ? none : formatValue(v, '', suffix)

  return (
    <div className="flex w-full flex-col gap-5 pb-12 font-sans">
      {/* Header like the gym page: back, photo, name, status; block and delete on the right */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={() => router.push('/customers')}
            aria-label={t.details.goBack}
            title={t.details.goBack}
            className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-[6px] text-[#476c8c] transition-colors hover:bg-[#f4f8fa] hover:text-[#14234b]"
          >
            <ArrowLeft size={18} />
          </button>
          {customer.photoUrl ? (
            <Image src={customer.photoUrl} width={36} height={36} alt="" className="size-9 shrink-0 rounded-[6px] object-cover" />
          ) : (
            <span className="flex size-9 shrink-0 items-center justify-center rounded-[6px] bg-[#00b4cc]/10 text-[13px] font-semibold text-[#00808f]">
              {initials || 'FN'}
            </span>
          )}
          <h1 className="truncate text-lg font-semibold text-[#14234b]" title={fullName}>{fullName}</h1>
          <StatusBadge tone={CUSTOMER_STATUS_TONE[status]}>{getCustomerStatusLabel(status, t.lists)}</StatusBadge>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setBlockOpen(true)} className="fn-control is-danger">
            <Ban size={15} />
            <span>{status === 'blocked' ? t.details.unblock : t.details.block}</span>
          </button>
          <button type="button" onClick={() => setDeleteUserOpen(true)} className="fn-control is-danger">
            <Trash2 size={15} />
            <span>{t.details.deleteUser}</span>
          </button>
        </div>
      </header>

      <div className="w-full border-b border-[#e6ebf0]">
        <nav className="-mb-px flex w-full overflow-x-auto no-scrollbar" aria-label={fullName}>
          {CUSTOMER_TABS.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              aria-current={tab === item.key ? 'page' : undefined}
              className={cn(
                'flex-1 shrink-0 cursor-pointer whitespace-nowrap border-b-2 px-3 pb-2.5 pt-1 text-center text-[13.5px] font-medium outline-none transition-colors focus-visible:bg-[#00b4cc]/[0.06]',
                tab === item.key ? 'border-[#00b4cc] text-[#14234b]' : 'border-transparent text-[#476c8c] hover:text-[#14234b]',
              )}
            >
              {t.details[item.labelKey]}
            </button>
          ))}
        </nav>
      </div>

      {tab === 'profile' && (
        <div className="grid items-start gap-5 lg:grid-cols-[1fr_320px]">
          <div className="flex flex-col gap-5">
            <Card title={t.details.personalInfo}>
              <InfoList
                rows={[
                  [t.details.userId, <span key="id" className="tabular-nums">{customer.id}</span>],
                  [t.details.phoneNumber, val(customer.phoneNumber)],
                  [t.details.email, val(customer.email)],
                  [t.details.birthDate, val(customer.birthDate)],
                  [t.details.goal, val(customer.goal === 'N/A' ? null : customer.goal)],
                  [t.details.coinBalance, <span key="coin" className="font-medium tabular-nums text-[#00808f]">{formatCoinBalance(customer.coinBalance, '0')}</span>],
                  [t.details.registrationDate, customer.registeredAt ? formatDateTimeClean(customer.registeredAt, '') : none],
                  [t.details.platform, val(customer.platform)],
                ]}
              />
            </Card>
            <Card title={t.details.bodyMetrics}>
              <InfoList
                rows={[
                  [t.details.height, val(customer.height, 'cm')],
                  [t.details.weight, val(customer.weight, 'kg')],
                  [t.details.bmi, val(customer.bmi)],
                ]}
              />
            </Card>
          </div>

          <Card title={t.details.operations}>
            <div className="flex flex-col gap-2">
              <OpsBtn icon={Bell} label={t.details.sendPush} onClick={() => setPushOpen(true)} />
              <OpsBtn icon={MessageSquare} label={t.details.sendSms} onClick={() => setSmsOpen(true)} />
              <OpsBtn icon={Mail} label={t.details.sendEmail} onClick={() => setEmailOpen(true)} />
              <OpsBtn icon={Coins} label={t.details.sendCoin} onClick={() => setSendCoinOpen(true)} />
              <OpsBtn icon={Wallet} label={t.details.changeCoinBalance} onClick={() => setChangeCoinBalanceOpen(true)} />
              <OpsBtn icon={UserCog} label={t.details.changeRole} onClick={() => setRoleOpen(true)} />
              <OpsBtn icon={RefreshCw} label={t.details.resetDeviceLimit} onClick={handleResetDeviceLimit} />
            </div>
            <div className="flex flex-col gap-2 border-t border-[#f1f5f9] pt-4">
              <OpsBtn icon={ShieldCheck} label={t.modals.assignSubscriptionTitle || 'Abunəlik təyin et'} onClick={() => setAssignSubOpen(true)} />
              <OpsBtn icon={Trash2} label={t.details.deleteSubscription} onClick={() => setDeleteSubOpen(true)} danger />
            </div>
          </Card>
        </div>
      )}

      {tab === 'subscription' && <SubscriptionTab userId={String(customer.id)} />}
      {tab === 'payments' && <PaymentsTab userId={String(customer.id)} />}
      {tab === 'access' && <AccessTab userId={String(customer.id)} />}

       {/* Render Invoked Modals */}
       {pushOpen && <PushModal selectedUsers={[{ id: customer.id, fullName: fullName, email: customer.email, phoneNumber: customer.phoneNumber }]} onClose={() => setPushOpen(false)} />}
       {smsOpen && <SmsModal selectedUsers={[{ id: customer.id, fullName: fullName, email: customer.email, phoneNumber: customer.phoneNumber }]} onClose={() => setSmsOpen(false)} />}
       {emailOpen && <EmailModal selectedUsers={[{ id: customer.id, fullName: fullName, email: customer.email, phoneNumber: customer.phoneNumber }]} onClose={() => setEmailOpen(false)} />}
       {sendCoinOpen && (
         <SendCoinModal
           userId={customer.id}
           userName={fullName}
           onClose={() => setSendCoinOpen(false)}
           onSuccess={(balance) => {
             if (balance !== undefined && balance !== null) {
               setCustomer((prev) => ({ ...prev, coinBalance: balance }))
             }
           }}
         />
       )}
       {changeCoinBalanceOpen && (
         <ChangeCoinBalanceModal
           userId={customer.id}
           userName={fullName}
           currentBalance={customer.coinBalance}
           onClose={() => setChangeCoinBalanceOpen(false)}
           onSuccess={(balance) => {
             if (balance !== undefined && balance !== null) {
               setCustomer((prev) => ({ ...prev, coinBalance: balance }))
             }
           }}
         />
       )}
       {roleOpen && (
         <ChangeRoleModal
           userId={customer.id}
           currentRole={customer.role || null}
           onClose={() => setRoleOpen(false)}
           onSuccess={(newRole) => setCustomer(prev => ({ ...prev, role: newRole }))}
         />
       )}
       {deleteSubOpen && (
         <ConfirmDeleteSubscriptionModal
           userId={customer.id}
           onClose={() => setDeleteSubOpen(false)}
           onSuccess={() => {
             window.location.reload()
           }}
         />
       )}
       {assignSubOpen && (
         <AssignSubscriptionModal
           userId={customer.id}
           onClose={() => setAssignSubOpen(false)}
           onSuccess={() => {
             window.location.reload()
           }}
         />
       )}
       {resetDeviceLimitOpen && (
         <ResetDeviceLimitModal
           userId={customer.id}
           onClose={() => setResetDeviceLimitOpen(false)}
           onSuccess={() => router.refresh()}
         />
       )}
       {blockOpen && (
         <BlockModal 
           selectedUsers={[{ id: customer.id, fullName: fullName, email: customer.email, phoneNumber: customer.phoneNumber, userStatus: customer.userStatus }]} 
           mode={status === 'blocked' ? 'unblock' : 'block'}
           onClose={() => setBlockOpen(false)} 
           onSuccess={() => {
             if (status === 'blocked') {
               setCustomer(prev => ({ ...prev, userStatus: 'ACTIVE' }))
             } else {
               setCustomer(prev => ({ ...prev, userStatus: 'DELETED' }))
             }
           }}
         />
       )}
        {deleteUserOpen && (
          <ConfirmDeleteUserModal
            isLoading={deleteUserMutation.isPending}
            onConfirm={() => {
              deleteUserMutation.mutate(customer.id, {
                onSuccess: () => {
                  setDeleteUserOpen(false)
                  setModalConfig({ isOpen: true, message: t.details.userDeleted, type: "success" })
                  setTimeout(() => {
                    router.push('/customers')
                  }, 1000)
                },
                onError: (err: any) => {
                  setModalConfig({ isOpen: true, message: err?.message || t.details.userDeleteFailed, type: "error" })
                }
              })
            }}
            onCancel={() => setDeleteUserOpen(false)}
          />
        )}
        <SuccessAnimationModal
          isOpen={modalConfig.isOpen}
          onClose={() => setModalConfig((prev) => ({ ...prev, isOpen: false }))}
          message={modalConfig.message}
          type={modalConfig.type}
        />
     </div>
   )
 }
