'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useT } from '@/lib/i18n'
import {
  useCustomerListQuery,
  useCustomersSummaryQuery,
  useSubscriptionPackageNamesQuery,
  type CustomerSubscriptionType,
  getCustomers,
  type CustomerListItem,
} from '@/modules/customers'
import { formatDay } from '@/components/dashboard/format'
import { PAGE_SIZE } from './list/customer-list-constants'
import { CustomerFilters, CustomerStats } from './list/customer-list-controls'
import { CustomerBulkActions, EmailModal, PushModal, SmsModal, BlockModal, BulkSendCoinModal } from './list/customer-message-modals'
import { CustomerPagination, CustomerTable } from './list/customer-list-table'
import {
  type CustomerSortValue,
  normalizeCustomerStatus,
  normalizeSubscriptionStatus,
  getCustomerStatusLabel,
  getSubscriptionStatusLabel,
} from './list/customer-list-utils'

const SUBSCRIPTION_STATUSES = ['ACTIVE', 'FROZEN', 'FINISHED', 'LAST_7_DAYS'] as const

function parseSubscriptionStatus(value: string | null) {
  return SUBSCRIPTION_STATUSES.find((status) => status === value) ?? null
}

export function CustomersList() {
  const router = useRouter()
  // The dashboard opens this list already filtered.
  const params = useSearchParams()
  const t = useT()
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [sortBy, setSortBy] = useState<CustomerSortValue | null>(null)
  const [pkg, setPkg] = useState<number | null>(Number(params.get('package')) || null)
  const [duration, setDuration] = useState<number | null>(Number(params.get('duration')) || null)
  const [subStatus, setSubStatus] = useState<Exclude<CustomerSubscriptionType, 'ALL'> | null>(
    parseSubscriptionStatus(params.get('status')),
  )
  const registrationFrom = params.get('registrationFrom')
  const registrationTo = params.get('registrationTo')
  const registered =
    registrationFrom && registrationTo ? { registrationFrom, registrationTo } : undefined
  const [selected, setSelected] = useState<Map<number, CustomerListItem>>(new Map())
  const [isSelectingAll, setIsSelectingAll] = useState(false)
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(PAGE_SIZE)
  const [pushOpen, setPushOpen] = useState(false)
  const [smsOpen, setSmsOpen] = useState(false)
  const [emailOpen, setEmailOpen] = useState(false)
  const [blockOpen, setBlockOpen] = useState(false)
  const [sendCoinOpen, setSendCoinOpen] = useState(false)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim())
    }, 350)

    return () => window.clearTimeout(timer)
  }, [search])

  const customersQuery = useCustomerListQuery({
    page: page - 1,
    size: perPage,
    search: debouncedSearch || undefined,
    packageId: pkg ?? undefined,
    packageDuration: duration ?? undefined,
    subscriptionStatus: subStatus ?? undefined,
    ...registered,
    sort: sortBy ?? undefined,
  })
  const packageNamesQuery = useSubscriptionPackageNamesQuery()
  const summaryQuery = useCustomersSummaryQuery()
  // Server already returns the current page in sort order — no client re-sort (avoids
  // fighting pagination and a second pass over the same 10 rows).
  const customers = customersQuery.data?.items ?? []

  useEffect(() => {
    setSelected(new Map())
  }, [search, pkg, duration, subStatus, registrationFrom, registrationTo])

  async function toggleAll() {
    const allOnPage = customers.length > 0 && customers.every((customer) => selected.has(customer.id))
    // Header check selects every matching customer; uncheck must clear the whole Map
    // (previously only removed the current page, leaving thousands still selected).
    if (allOnPage) {
      setSelected(new Map())
      return
    }

    setIsSelectingAll(true)
    try {
      const res = await getCustomers({
        page: 0,
        size: 100000, // Fetch all matching users matching search & filters
        search: debouncedSearch || undefined,
        packageId: pkg ?? undefined,
        packageDuration: duration ?? undefined,
        subscriptionStatus: subStatus ?? undefined,
        ...registered,
        sort: sortBy ?? undefined,
        roles: ['ROLE_USER'],
      })
      const allItems = res?.items ?? []
      setSelected(() => {
        const next = new Map<number, CustomerListItem>()
        allItems.forEach((customer) => {
          next.set(customer.id, customer)
        })
        return next
      })
    } catch (err) {
      console.error('Failed to select all customers:', err)
    } finally {
      setIsSelectingAll(false)
    }
  }

  function toggleOne(id: number) {
    setSelected((prev) => {
      const next = new Map(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        const customer = customers.find((c) => c.id === id)
        if (customer) {
          next.set(id, customer)
        }
      }
      return next
    })
  }

  function handleSortChange(value: CustomerSortValue | null) {
    setSortBy(value)
    setPage(1) // sort must restart at page 1 so server pages stay consistent
  }

  const total = customersQuery.data?.total ?? 0
  const summary = summaryQuery.data
  const stats = {
    total: summary?.total ?? total,
    last7: summary?.last7Days ?? 0,
    expired: summary?.finished ?? 0,
    active: summary?.active ?? 0,
    frozen: summary?.frozen ?? 0,
  }
  const packageOptions = packageNamesQuery.data ?? []

  const selectedUsers = useMemo(() => {
    return Array.from(selected.values())
  }, [selected])

  const blockMode = useMemo(() => {
    if (selectedUsers.length === 0) return 'disabled'
    const allBlocked = selectedUsers.every((u) => normalizeCustomerStatus(u.userStatus) === 'blocked')
    const allNonBlocked = selectedUsers.every((u) => normalizeCustomerStatus(u.userStatus) !== 'blocked')
    if (allBlocked) return 'unblock'
    if (allNonBlocked) return 'block'
    return 'disabled'
  }, [selectedUsers])

  function handleExport() {
    if (selected.size === 0) return

    const selectedList = Array.from(selected.values())
    const csvRows = [
      ['ID', 'Ad / Soyad', 'Telefon', 'Email', 'Status', 'Abunəlik'],
      ...selectedList.map((u) => [
        u.id,
        u.fullName || '',
        u.phoneNumber || '',
        u.email || '',
        getCustomerStatusLabel(normalizeCustomerStatus(u.userStatus), t.lists),
        getSubscriptionStatusLabel(normalizeSubscriptionStatus(u.subscriptionStatus), t.lists),
      ]),
    ]

    const csvContent = csvRows
      .map((row) => row.map((val) => `"${String(val).replace(/"/g, '""')}"`).join(','))
      .join('\n')

    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', `customers_${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-xl font-bold text-foreground">{t.lists.customersTitle}</h1>

      <CustomerStats
        total={stats.total}
        last7={stats.last7}
        expired={stats.expired}
        active={stats.active}
        frozen={stats.frozen}
        trends={summary?.trends}
        trendStart={summary?.dateFrom}
        loading={summaryQuery.isLoading}
        selectedStatus={subStatus}
        onStatusClick={(status) => {
          setSubStatus(status)
          setPage(1)
        }}
      />

      <CustomerFilters
        search={search}
        onSearchChange={(value) => {
          setSearch(value)
          setPage(1)
        }}
        packageOptions={packageOptions}
        selectedPackageId={pkg}
        onPackageChange={(value) => {
          setPkg(value)
          setPage(1)
        }}
        duration={duration}
        onDurationChange={(value) => {
          setDuration(value)
          setPage(1)
        }}
        subscriptionStatus={subStatus}
        onSubscriptionStatusChange={(value) => {
          setSubStatus(value)
          setPage(1)
        }}
        sortBy={sortBy}
        onSortChange={handleSortChange}
      />

      {registered ? (
        <div className="flex items-center gap-3 text-sm">
          <span className="text-foreground">
            Qeydiyyat: {formatDay(registered.registrationFrom)} – {formatDay(registered.registrationTo)}
          </span>
          <button
            type="button"
            onClick={() => {
              setPage(1)
              router.replace('/customers')
            }}
            className="font-medium text-[#007f91] hover:underline"
          >
            Filtri sil
          </button>
        </div>
      ) : null}

      <CustomerTable
        customers={customers}
        isLoading={customersQuery.isLoading}
        selected={new Set(selected.keys())}
        onToggleAll={toggleAll}
        onToggleOne={toggleOne}
        onView={(id) => router.push(`/customers/${id}`)}
        isSelectingAll={isSelectingAll}
        sortBy={sortBy}
        onSortChange={handleSortChange}
        onClearSelection={() => setSelected(new Map())}
        selectionActions={
          <CustomerBulkActions
            selectedCount={selected.size}
            onOpenPush={() => setPushOpen(true)}
            onOpenSms={() => setSmsOpen(true)}
            onOpenEmail={() => setEmailOpen(true)}
            onOpenBlock={() => setBlockOpen(true)}
            onOpenSendCoin={() => setSendCoinOpen(true)}
            blockMode={blockMode}
            onExport={handleExport}
          />
        }
      />

      {customersQuery.isError && (
        <p className="text-sm text-red-500">{t.lists.customersError}</p>
      )}
      {packageNamesQuery.isError && (
        <p className="text-sm text-red-500">{t.lists.packagesError}</p>
      )}
      {packageNamesQuery.isLoading && (
        <p className="text-xs text-muted-foreground">{t.lists.packagesLoading}</p>
      )}

      <CustomerPagination
        total={total}
        page={page}
        perPage={perPage}
        onChange={setPage}
        onPerPageChange={(n) => {
          setPerPage(n)
          setPage(1)
        }}
      />

      {pushOpen && <PushModal selectedUsers={selectedUsers} onClose={() => setPushOpen(false)} />}
      {smsOpen && <SmsModal selectedUsers={selectedUsers} onClose={() => setSmsOpen(false)} />}
      {emailOpen && <EmailModal selectedUsers={selectedUsers} onClose={() => setEmailOpen(false)} />}
      {sendCoinOpen && <BulkSendCoinModal selectedUsers={selectedUsers} onClose={() => setSendCoinOpen(false)} />}
      {blockOpen && (
        <BlockModal 
          selectedUsers={selectedUsers} 
          mode={blockMode === 'unblock' ? 'unblock' : 'block'}
          onClose={() => setBlockOpen(false)} 
          onSuccess={() => {
            customersQuery.refetch()
            setSelected(new Map())
          }}
        />
      )}
    </div>
  )
}
