'use client'

import { TablePagination } from '@/components/ui/table-pagination'
import { useState, useEffect, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import { FilePen, Plus } from 'lucide-react'
import { SORT_OPTIONS } from '@/lib/gyms-data'
import { useAdminGymsQuery, type AdminGymListItem, type AdminGymSort } from '@/modules/gyms'
import { getAdminGyms, getGymAdminDetails } from '@/modules/gyms/api/gyms.service'
import { StatusBadge } from '@/components/ui/status-badge'
import { ListSearch, SortMenu } from '@/components/ui/list-toolbar'
import { ExportGymsModal, type ExportFormat, type ExportScope } from './modals/export-gyms-modal'
import { hasGymDraft, useGymStore } from '@/lib/store/gym-store'
import { ConfirmDeleteModal } from './modals/confirm-delete-modal'
import { useT } from '@/lib/i18n'
import { AdminDataTable, type AdminDataTableColumn } from '@/components/ui/admin-data-table'

const PER_PAGE = 10

function extractGymCategories(g: AdminGymListItem, details?: any) {
  let mainCat = '-'
  let subCatsStr = '-'

  if (details) {
    if (details.mainCategories && details.mainCategories.length > 0) {
      mainCat = details.mainCategories.map((c: any) => c.name).join(', ')
    } else if (details.category?.name) {
      mainCat = details.category.name
    } else if (details.categoryName) {
      mainCat = details.categoryName
    } else if (details.categories && details.categories.length > 0) {
      mainCat = details.categories[0].name
    } else if (details.descriptions && details.descriptions.length > 0) {
      mainCat = details.descriptions[0].categoryName
    }

    if (details.subCategories && details.subCategories.length > 0) {
      subCatsStr = details.subCategories.map((c: any) => (typeof c === 'string' ? c : c.name)).join(', ')
    } else if (details.subCategory?.name) {
      subCatsStr = details.subCategory.name
    } else if (details.categories && details.categories.length > 1) {
      subCatsStr = details.categories.slice(1).map((c: any) => c.name).join(', ')
    } else if (details.descriptions && details.descriptions.length > 1) {
      subCatsStr = details.descriptions.slice(1).map((d: any) => d.categoryName).filter(Boolean).join(', ')
    }
  }

  if (mainCat === '-' || !mainCat) {
    mainCat = (g as any).mainCategoryName || (g as any).categoryName || '-'
  }
  if (subCatsStr === '-' || !subCatsStr) {
    if ((g as any).subCategoryName) {
      subCatsStr = (g as any).subCategoryName
    } else if (Array.isArray((g as any).subCategories) && (g as any).subCategories.length > 0) {
      subCatsStr = (g as any).subCategories.map((c: any) => (typeof c === 'string' ? c : c.name)).join(', ')
    }
  }

  return {
    mainCat: mainCat || '-',
    subCats: subCatsStr || '-',
  }
}

export function GymsList() {
  const t = useT()
  const router = useRouter()

  // The wizard draft lives in localStorage; read it after mount so server and client render the same.
  const draftStore = useGymStore()
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  const draft = mounted && hasGymDraft(draftStore)
  const draftSteps = draftStore.completedSteps.length
  const [discardOpen, setDiscardOpen] = useState(false)
  const startNewGym = () => {
    if (!draft) draftStore.resetGym()
    router.push('/gyms/new')
  }

  const [query, setQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [sortValue, setSortValue] = useState<AdminGymSort>('newest')
  const [currentPage, setCurrentPage] = useState(1)

  // Selection states
  const [selected, setSelected] = useState<Map<number, AdminGymListItem>>(new Map())
  const [isSelectingAll, setIsSelectingAll] = useState(false)

  // Export modal state
  const [exportModalOpen, setExportModalOpen] = useState(false)

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query.trim()), 350)
    return () => window.clearTimeout(timer)
  }, [query])

  const gymsQuery = useAdminGymsQuery({
    query: debouncedQuery || undefined,
    sort: sortValue,
    page: currentPage,
    pageSize: PER_PAGE,
  })

  // Clear selections when page or search/sort filters change
  useEffect(() => {
    setSelected(new Map())
  }, [currentPage, debouncedQuery, sortValue])

  const gyms = gymsQuery.data?.items ?? []
  const total = gymsQuery.data?.total ?? 0

  const allOnPage = gyms.length > 0 && gyms.every((gym) => selected.has(gym.id))
  const selectedList = Array.from(selected.values())

  async function toggleAll() {
    if (allOnPage) {
      setSelected((prev) => {
        const next = new Map(prev)
        gyms.forEach((gym) => next.delete(gym.id))
        return next
      })
    } else {
      setIsSelectingAll(true)
      try {
        const res = await getAdminGyms({
          query: debouncedQuery || undefined,
          sort: sortValue,
          page: 1,
          pageSize: 100000,
        })
        const allItems = res?.items ?? []
        setSelected((prev) => {
          const next = new Map(prev)
          allItems.forEach((gym) => {
            next.set(gym.id, gym)
          })
          return next
        })
      } catch (err) {
        console.error('Failed to select all gyms:', err)
      } finally {
        setIsSelectingAll(false)
      }
    }
  }

  function toggleOne(gym: AdminGymListItem) {
    setSelected((prev) => {
      const next = new Map(prev)
      if (next.has(gym.id)) {
        next.delete(gym.id)
      } else {
        next.set(gym.id, gym)
      }
      return next
    })
  }

  const someOnPage = gyms.some((gym) => selected.has(gym.id))

  const tableColumns: AdminDataTableColumn<AdminGymListItem>[] = useMemo(
    () => [
      {
        id: 'name',
        label: t.gyms.gymName,
        defaultWidth: 220,
        minWidth: 140,
        maxWidth: 420,
        flex: true,
        render: (gym) => (
          <span className="block truncate" title={gym.name}>
            {gym.name}
          </span>
        ),
      },
      {
        id: 'address',
        label: t.gyms.address,
        defaultWidth: 260,
        minWidth: 160,
        maxWidth: 480,
        flex: true,
        render: (gym) => (
          <span className="block truncate" title={gym.fullAddress}>
            {gym.fullAddress}
          </span>
        ),
      },
      {
        id: 'owner',
        label: t.gyms.owner,
        defaultWidth: 180,
        minWidth: 120,
        maxWidth: 320,
        render: (gym) => (
          <span className="block truncate" title={gym.ownerName || ''}>
            {gym.ownerName || ''}
          </span>
        ),
      },
      {
        id: 'status',
        label: t.gyms.status,
        defaultWidth: 120,
        minWidth: 100,
        maxWidth: 180,
        render: (gym) =>
          gym.status === 'ACTIVE' ? (
            <StatusBadge tone="success">{t.gyms.active}</StatusBadge>
          ) : gym.status === 'DRAFT' ? (
            <StatusBadge tone="neutral">{t.gyms.draft}</StatusBadge>
          ) : (
            <StatusBadge tone="danger">{t.gyms.inactive}</StatusBadge>
          ),
      },
    ],
    [t],
  )

  const getSortLabel = (val: string) => {
    switch (val) {
      case 'newest':
        return t.gyms.sortNewest
      case 'name_asc':
        return t.gyms.sortNameAsc
      case 'name_desc':
        return t.gyms.sortNameDesc
      case 'deactivated':
        return t.gyms.sortDeactivated
      case 'address_asc':
        return t.gyms.sortAddressAsc
      default:
        return val
    }
  }

  async function handleExecuteExport(format: ExportFormat, scope: ExportScope) {
    let exportItems: AdminGymListItem[] = []
    if (scope === 'selected') {
      exportItems = selectedList
    } else {
      if (total > 0 && gyms.length === total) {
        exportItems = gyms
      } else {
        const res = await getAdminGyms({
          query: debouncedQuery || undefined,
          sort: sortValue,
          page: 1,
          pageSize: 100000,
        })
        exportItems = res?.items ?? gyms
      }
    }

    if (exportItems.length === 0) return

    // Fetch detailed info for each gym to populate categories, subcategories, contact info
    const detailedGyms = await Promise.all(
      exportItems.map(async (g) => {
        try {
          const details = await getGymAdminDetails(g.id)
          return { g, details }
        } catch {
          return { g, details: null }
        }
      })
    )

    const dateStr = new Date().toISOString().slice(0, 10)

    if (format === 'csv') {
      const headers = ['ID', 'Zal adı', 'Ana kateqoriya', 'Alt kateqoriyalar', 'Ünvan', 'Telefon', 'Email', 'Məsul şəxs', 'Status']
      const rows = detailedGyms.map(({ g, details }) => {
        const { mainCat, subCats } = extractGymCategories(g, details)
        return [
          g.id,
          g.name || details?.name || '',
          mainCat,
          subCats,
          g.fullAddress || details?.address || '',
          details?.phone || '',
          details?.email || '',
          g.ownerName || '',
          g.status === 'ACTIVE' ? 'Aktiv' : 'Deaktiv',
        ]
      })
      const csvContent = [headers, ...rows]
        .map((row) => row.map((val) => `"${String(val ?? '').replace(/"/g, '""')}"`).join(','))
        .join('\n')
      const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.setAttribute('download', `gyms_${dateStr}.csv`)
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
    } else if (format === 'json') {
      const exportData = detailedGyms.map(({ g, details }) => {
        const { mainCat, subCats } = extractGymCategories(g, details)
        return {
          id: g.id,
          name: g.name || details?.name,
          mainCategory: mainCat,
          subCategories: subCats,
          address: g.fullAddress || details?.address,
          phone: details?.phone || '',
          email: details?.email || '',
          owner: g.ownerName,
          status: g.status,
        }
      })
      const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json;charset=utf-8;' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.setAttribute('download', `gyms_${dateStr}.json`)
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
    } else if (format === 'pdf') {
      const printWindow = window.open('', '_blank')
      if (!printWindow) return

      const formattedDate = new Date().toLocaleDateString('az-AZ')
      const rowsHtml = detailedGyms
        .map(({ g, details }, idx) => {
          const { mainCat, subCats } = extractGymCategories(g, details)
          return `
          <tr style="background-color: ${idx % 2 === 0 ? '#ffffff' : '#f9fafb'}; border-bottom: 1px solid #e5e7eb;">
            <td style="padding: 10px 12px; font-size: 12px; color: #111827;">${g.id}</td>
            <td style="padding: 10px 12px; font-size: 12px; font-weight: 600; color: #111827;">${escapeHtml(g.name || details?.name)}</td>
            <td style="padding: 10px 12px; font-size: 12px; color: #008799; font-weight: 500;">${escapeHtml(mainCat)}</td>
            <td style="padding: 10px 12px; font-size: 12px; color: #4b5563;">${escapeHtml(subCats)}</td>
            <td style="padding: 10px 12px; font-size: 12px; color: #374151;">${escapeHtml(g.fullAddress || details?.address)}</td>
            <td style="padding: 10px 12px; font-size: 12px; color: #374151;">${escapeHtml(g.ownerName || '-')}</td>
            <td style="padding: 10px 12px; font-size: 12px; text-align: center;">
              <span style="display: inline-block; padding: 3px 8px; border-radius: 9999px; font-size: 10px; font-weight: 600; text-transform: uppercase; ${
                g.status === 'ACTIVE'
                  ? 'background-color: #dcfce7; color: #166534;'
                  : 'background-color: #f3f4f6; color: #4b5563;'
              }">
                ${g.status === 'ACTIVE' ? 'Aktiv' : 'Deaktiv'}
              </span>
            </td>
          </tr>
        `
        })
        .join('')

      const html = `
        <!DOCTYPE html>
        <html>
          <head>
            <title>FitNest - Zallar Hesabatı</title>
            <meta charset="utf-8" />
            <style>
              @page { size: A4 landscape; margin: 12mm; }
              body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #111827; margin: 0; padding: 16px; }
              .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #00B4CC; padding-bottom: 14px; margin-bottom: 20px; }
              .logo { font-size: 24px; font-weight: 800; color: #00B4CC; letter-spacing: -0.5px; }
              .title { font-size: 18px; font-weight: 700; color: #111827; margin: 0 0 4px 0; }
              .meta { font-size: 12px; color: #6b7280; }
              table { width: 100%; border-collapse: collapse; margin-top: 12px; }
              th { background-color: rgba(0, 180, 204, 0.12); color: #008799; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; padding: 10px 12px; text-align: left; border-bottom: 2px solid #00B4CC; }
              .footer { margin-top: 28px; padding-top: 14px; border-top: 1px solid #e5e7eb; font-size: 11px; color: #9ca3af; display: flex; justify-content: space-between; }
            </style>
          </head>
          <body>
            <div class="header">
              <div>
                <div class="logo">FitNest Admin</div>
                <div class="meta">Tarix: ${formattedDate} | Ümumi zal sayı: ${exportItems.length}</div>
              </div>
              <div>
                <h1 class="title">Zallar Hesabatı (Kateqoriyalarla)</h1>
              </div>
            </div>
            <table>
              <thead>
                <tr>
                  <th style="width: 45px;">ID</th>
                  <th>Zal Adı</th>
                  <th>Ana Kateqoriya</th>
                  <th>Alt Kateqoriyalar</th>
                  <th>Ünvan</th>
                  <th>Məsul Şəxs</th>
                  <th style="text-align: center; width: 80px;">Status</th>
                </tr>
              </thead>
              <tbody>
                ${rowsHtml}
              </tbody>
            </table>
            <div class="footer">
              <span>Məxfilik: Yalnız Daxili İstifadə Üçün</span>
              <span>FitNest Admin Panel</span>
            </div>
            <script>
              window.onload = function() { window.print(); }
            </script>
          </body>
        </html>
      `
      printWindow.document.write(html)
      printWindow.document.close()
    }
  }

  function escapeHtml(str: string) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
  }

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-xl font-semibold text-foreground">{t.gyms.title}</h1>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3">
        <ListSearch
          value={query}
          onChange={(value) => {
            setQuery(value)
            setCurrentPage(1)
          }}
          placeholder={t.gyms.searchToolbarPlaceholder}
        />
        <SortMenu
          title={t.gyms.sort}
          value={sortValue}
          options={SORT_OPTIONS.map((opt) => ({ value: opt.value as AdminGymSort, label: getSortLabel(opt.value) }))}
          onChange={(value) => {
            setSortValue(value)
            setCurrentPage(1)
          }}
        />

        {/* New Gym Button */}
        <button
          type="button"
          onClick={startNewGym}
          className={`flex h-[40px] cursor-pointer items-center gap-2 rounded-[6px] px-4 text-sm font-semibold text-white transition-colors ${draft ? 'bg-[#f59e0b] hover:bg-[#d97706]' : 'bg-[#00B4CC] hover:bg-[#008799]'}`}
        >
          {draft ? <FilePen size={15} /> : <Plus size={15} />}
          {draft ? 'Qaralamaya davam et' : t.gyms.newGym}
        </button>
      </div>

      {draft ? (
        <div role="status" className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[6px] border border-[#f59e0b]/35 border-l-4 border-l-[#f59e0b] bg-[#fffbeb] px-4 py-3">
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="text-[14px] font-semibold text-[#14234b]">
              Yarımçıq zal: {draftStore.step1Data?.name?.trim() || 'Adsız zal'}
            </span>
            <span className="text-[12.5px] text-[#92400e]">
              {draftSteps} / 7 addım tamamlanıb · zal hələ yaradılmayıb, qaralama bu cihazda saxlanılır
            </span>
          </div>
          <button type="button" onClick={() => setDiscardOpen(true)} className="h-9 cursor-pointer rounded-[6px] px-3 text-[13px] font-medium text-[#b45309] transition-colors hover:bg-[#f59e0b]/12">
            Qaralamanı sil
          </button>
          <button type="button" onClick={startNewGym} className="h-9 cursor-pointer rounded-[6px] bg-[#f59e0b] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#d97706]">
            Davam et
          </button>
        </div>
      ) : null}

      {discardOpen ? (
        <ConfirmDeleteModal
          name={draftStore.step1Data?.name?.trim() || 'Adsız zal'}
          description="Qaralamadakı bütün məlumatlar silinəcək. Bu əməliyyatı geri qaytarmaq olmaz."
          onConfirm={() => {
            draftStore.resetGym()
            setDiscardOpen(false)
          }}
          onCancel={() => setDiscardOpen(false)}
        />
      ) : null}

      {!gymsQuery.isLoading && gyms.length === 0 ? (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="flex flex-col items-center gap-4 py-20 text-center">
            <p className="text-sm font-semibold text-foreground">{t.common.noData}</p>
            <button
              type="button"
              onClick={startNewGym}
              className="inline-flex items-center gap-2 rounded-lg bg-[#00B4CC] px-4 py-2 text-sm font-semibold text-white hover:bg-[#008799] transition-colors cursor-pointer"
            >
              <Plus size={15} />
              {t.gyms.addNewGym}
            </button>
          </div>
        </div>
      ) : (
        <AdminDataTable
          storageKey="gyms"
          columns={tableColumns}
          rows={gyms}
          getRowId={(row) => row.id}
          isLoading={gymsQuery.isLoading}
          emptyTitle={t.common.noData}
          onRowClick={(gym) => router.push(`/gyms/${gym.id}`)}
          selectedCount={selected.size}
          selectedLabel={t.gyms.selectedCount.replace('{count}', String(selected.size))}
          onClearSelection={() => setSelected(new Map())}
          selectionActions={
            <button type="button" onClick={() => setExportModalOpen(true)} className="fn-control">
              <Image src="/export-icon.svg" width={15} height={15} alt="" />
              <span>Export</span>
            </button>
          }
          selection={{
            headerChecked: allOnPage,
            headerIndeterminate: someOnPage && !allOnPage,
            onToggleAll: toggleAll,
            isSelectingAll,
            isRowSelected: (id) => selected.has(Number(id)),
            onToggleRow: (id) => {
              const gym = gyms.find((g) => g.id === Number(id))
              if (gym) toggleOne(gym)
            },
          }}
        />
      )}

      {!gymsQuery.isLoading && <TablePagination total={total} page={currentPage} perPage={PER_PAGE} onChange={setCurrentPage} />}

      <ExportGymsModal
        isOpen={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        selectedGyms={selectedList}
        totalGymsCount={total}
        onExecuteExport={handleExecuteExport}
      />

      {gymsQuery.isError && <p className="text-sm text-red-500">{t.gyms.loadFailed}</p>}
    </div>
  )
}

