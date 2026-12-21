'use client'

import { useState } from 'react'
import { SectionTabs } from '@/components/ui/section-tabs'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, UserCog, RefreshCw, Ban, Trash2, ShieldCheck, Bell, MessageSquare, Mail, Coins, Wallet, KeyRound, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { apiGet } from '@/lib/api/client'
import { StatusBadge } from '@/components/ui/status-badge'
import type { CustomerProfile } from '@/modules/customers'
import { CUSTOMER_STATUS_TONE, getCustomerStatusLabel, normalizeCustomerStatus } from '../customers/list/customer-list-utils'
import { PushModal, SmsModal, EmailModal, BlockModal } from '../customers/list/customer-message-modals'
import { ChangeRoleModal } from '../customers/modals/change-role-modal'
import { ConfirmDeleteSubscriptionModal } from '../customers/modals/confirm-delete-subscription-modal'
import { AssignSubscriptionModal } from '../customers/modals/assign-subscription-modal'
import { ResetPasswordModal } from './reset-password-modal'
import { ResetDeviceLimitModal } from '../customers/modals/reset-device-limit-modal'
import { ConfirmDeleteUserModal } from '../customers/modals/confirm-delete-user-modal'
import { SendCoinModal } from '../customers/modals/send-coin-modal'
import { ChangeCoinBalanceModal } from '../customers/modals/change-coin-balance-modal'
import { useHardDeleteUserMutation } from '@/modules/customers'
import { SuccessAnimationModal } from '@/components/ui/success-animation-modal'
import { useT } from '@/lib/i18n'
import { SubscriptionTab } from '../customers/tabs/subscription-tab'
import { PaymentsTab } from '../customers/tabs/payments-tab'
import { AccessTab } from '../customers/tabs/access-tab'

const CUSTOMER_TABS = [
  { key: 'profile', labelKey: 'tabProfile' },
  { key: 'subscription', labelKey: 'tabSubscription' },
  { key: 'payments', labelKey: 'tabPayments' },
  { key: 'access', labelKey: 'tabAccess' },
] as const

/** A gym the partner runs, with the role picked for them there. */
type PartnerGym = { adminId: number; gymId: number; gymName: string; role: string }

const formatCoin = (value: number | null | undefined) =>
  value === null || value === undefined || Number.isNaN(Number(value)) ? '0' : new Intl.NumberFormat('az-AZ', { maximumFractionDigits: 2 }).format(Number(value))

const isSuperRole = (role?: string | null) => role?.trim().toLowerCase() === 'super admin'

function formatDateTimeClean(val: string | null | undefined, fallback: string) {
  if (!val) return fallback
  const d = new Date(val)
  if (isNaN(d.getTime())) return val.split('.')[0].replace('T', ', ')
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}, ${pad(d.getHours())}:${pad(d.getMinutes())}`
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

function RoleBadge({ superAdmin }: { superAdmin: boolean }) {
  return <StatusBadge tone={superAdmin ? 'brand' : 'neutral'}>{superAdmin ? 'Super admin' : 'Admin'}</StatusBadge>
}

export function PartnerDetail({ customer: initialCustomer }: { customer: CustomerProfile }) {
  const router = useRouter()
  const t = useT()
  const [customer, setCustomer] = useState(initialCustomer)
  const [tab, setTab] = useState('profile')
  const [pushOpen, setPushOpen] = useState(false)
  const [smsOpen, setSmsOpen] = useState(false)
  const [emailOpen, setEmailOpen] = useState(false)
  const [resetPwdOpen, setResetPwdOpen] = useState(false)
  const [roleOpen, setRoleOpen] = useState(false)
  const [deleteSubOpen, setDeleteSubOpen] = useState(false)
  const [assignSubOpen, setAssignSubOpen] = useState(false)
  const [blockOpen, setBlockOpen] = useState(false)
  const [resetDeviceLimitOpen, setResetDeviceLimitOpen] = useState(false)
  const [deleteUserOpen, setDeleteUserOpen] = useState(false)
  const [sendCoinOpen, setSendCoinOpen] = useState(false)
  const [changeCoinBalanceOpen, setChangeCoinBalanceOpen] = useState(false)
  const [modalConfig, setModalConfig] = useState<{ isOpen: boolean; message: string; type: "success" | "error" }>({
    isOpen: false,
    message: "",
    type: "success",
  })

  const deleteUserMutation = useHardDeleteUserMutation()
  const gymsQuery = useQuery({
    queryKey: ['partner-gyms', customer.id],
    queryFn: () => apiGet<PartnerGym[]>(`/api/v1/admin/gyms/admins/by-user/${customer.id}`),
  })
  const gyms = gymsQuery.data ?? []

  const status = normalizeCustomerStatus(customer.userStatus)
  const initials = `${customer.name?.[0] ?? ''}${customer.surname?.[0] ?? ''}`.toUpperCase()
  const fullName = customer.fullName || [customer.name, customer.surname].filter(Boolean).join(' ') || 'Adsız'
  // Identity makes every gym admin ROLE_GYM_SUPER_ADMIN; the role chosen per gym is the real one.
  const superAdmin = gyms.length > 0 ? gyms.some((g) => isSuperRole(g.role)) : customer.role === 'ROLE_GYM_SUPER_ADMIN'

  const none = <span className="text-[#94a3b8]">{t.details.noData}</span>
  const val = (v: string | number | null | undefined, suffix?: string) =>
    v === null || v === undefined || v === '' ? none : suffix ? `${v} ${suffix}` : String(v)
  const self = [{ id: customer.id, fullName, email: customer.email, phoneNumber: customer.phoneNumber }]

  return (
    <div className="flex w-full flex-col gap-5 pb-12 font-sans">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={() => router.push('/partners')}
            aria-label={t.details.goBack}
            title={t.details.goBack}
            className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-[6px] text-[#476c8c] transition-colors hover:bg-[#f4f8fa] hover:text-[#14234b]"
          >
            <ArrowLeft size={18} />
          </button>
          <span className="flex size-9 shrink-0 items-center justify-center rounded-[6px] bg-[#00b4cc]/10 text-[13px] font-semibold text-[#00808f]">
            {initials || 'P'}
          </span>
          <h1 className="truncate text-lg font-semibold text-[#14234b]" title={fullName}>{fullName}</h1>
          <StatusBadge tone={CUSTOMER_STATUS_TONE[status]}>{getCustomerStatusLabel(status, t.lists)}</StatusBadge>
          {gymsQuery.isLoading ? null : <RoleBadge superAdmin={superAdmin} />}
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setBlockOpen(true)} className="fn-control is-danger">
            <Ban size={15} />
            <span>{status === 'blocked' ? t.details.unblock : t.details.block}</span>
          </button>
        </div>
      </header>

      <SectionTabs
        label={fullName}
        tabs={CUSTOMER_TABS.map((item) => ({ key: item.key, label: t.details[item.labelKey] }))}
        active={tab}
        onChange={setTab}
      />

      {tab === 'profile' && (
        <div className="grid items-start gap-5 lg:grid-cols-[1fr_320px]">
          <div className="flex flex-col gap-5">
            <Card title={t.details.personalInfo}>
              <InfoList
                rows={[
                  [t.details.userId, <span key="id" className="tabular-nums">{customer.id}</span>],
                  [t.details.role, gymsQuery.isLoading ? <span key="role" className="text-[#94a3b8]">…</span> : <RoleBadge key="role" superAdmin={superAdmin} />],
                  [t.details.phoneNumber, val(customer.phoneNumber)],
                  [t.details.email, val(customer.email)],
                  [t.details.birthDate, val(customer.birthDate)],
                  [t.details.goal, val(customer.goal === 'N/A' ? null : customer.goal)],
                  [t.details.coinBalance, <span key="coin" className="font-medium tabular-nums text-[#00808f]">{formatCoin(customer.coinBalance)}</span>],
                  [t.details.registrationDate, customer.registeredAt ? formatDateTimeClean(customer.registeredAt, '') : none],
                  [t.details.platform, val(customer.platform)],
                ]}
              />
            </Card>
            <Card title="Zallar">
              {gymsQuery.isLoading ? (
                <div className="flex flex-col gap-2">
                  {[0, 1].map((i) => <div key={i} className="h-11 animate-pulse rounded-[6px] bg-[#f1f5f9]" />)}
                </div>
              ) : gymsQuery.isError ? (
                <p className="text-sm text-[#e5484d]">Zallar yüklənmədi</p>
              ) : gyms.length === 0 ? (
                <p className="text-sm text-[#94a3b8]">Heç bir zala bağlı deyil</p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {gyms.map((gym) => (
                    <li key={gym.adminId}>
                      <Link
                        href={`/gyms/${gym.gymId}`}
                        className="group flex h-11 items-center gap-3 rounded-[6px] border border-[#e6ebf0] px-3 transition-colors hover:border-[#00b4cc] hover:bg-[#00b4cc]/[0.04]"
                      >
                        <span className="min-w-0 flex-1 truncate text-[13.5px] text-[#14234b]">{gym.gymName}</span>
                        <RoleBadge superAdmin={isSuperRole(gym.role)} />
                        <ChevronRight size={16} className="shrink-0 text-[#94a3b8] transition-transform group-hover:translate-x-0.5 group-hover:text-[#00b4cc]" />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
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
              <OpsBtn icon={KeyRound} label={t.details.resetPassword} onClick={() => setResetPwdOpen(true)} />
              <OpsBtn icon={UserCog} label={t.details.changeRole} onClick={() => setRoleOpen(true)} />
              <OpsBtn icon={RefreshCw} label={t.details.resetDeviceLimit} onClick={() => setResetDeviceLimitOpen(true)} />
            </div>
            <div className="flex flex-col gap-2 border-t border-[#f1f5f9] pt-4">
              <OpsBtn icon={ShieldCheck} label={t.modals.assignSubscriptionTitle || 'Abunəlik təyin et'} onClick={() => setAssignSubOpen(true)} />
              <OpsBtn icon={Trash2} label={t.details.deleteSubscription} onClick={() => setDeleteSubOpen(true)} danger />
              <OpsBtn icon={Trash2} label={t.details.deleteUser} onClick={() => setDeleteUserOpen(true)} danger />
            </div>
          </Card>
        </div>
      )}

      {tab === 'subscription' && <SubscriptionTab userId={String(customer.id)} />}
      {tab === 'payments' && <PaymentsTab userId={String(customer.id)} />}
      {tab === 'access' && <AccessTab userId={String(customer.id)} />}

      {/* Modals */}
      {pushOpen && (
        <PushModal
          selectedUsers={self}
          onClose={() => setPushOpen(false)} 
        />
      )}
      {smsOpen && (
        <SmsModal
          selectedUsers={self}
          onClose={() => setSmsOpen(false)} 
        />
      )}
      {emailOpen && (
        <EmailModal
          selectedUsers={self}
          onClose={() => setEmailOpen(false)} 
        />
      )}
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
      {resetPwdOpen && (
        <ResetPasswordModal 
          userId={customer.id} 
          onClose={() => setResetPwdOpen(false)} 
        />
      )}
      {roleOpen && (
        <ChangeRoleModal
          userId={customer.id}
          currentRole={customer.role ?? null}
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
                  router.push('/partners')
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
