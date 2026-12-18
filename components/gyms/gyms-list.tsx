'use client'

import { useDebouncedValue } from '@/lib/hooks/use-debounced-value'
import { TablePagination } from '@/components/ui/table-pagination'
import { useState, useEffect, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import { FilePen, Plus } from 'lucide-react'
import { useAdminGymsQuery, type AdminGymListItem, type AdminGymSort, type AdminGymStatusFilter } from '@/modules/gyms'
import { getAdminGymsExport } from '@/modules/gyms/api/gyms.service'
import { StatusBadge } from '@/components/ui/status-badge'
import { FilterMenu, ListSearch } from '@/components/ui/list-toolbar'
import { ExportGymsModal, type ExportFormat, type ExportScope } from './modals/export-gyms-modal'
import { hasGymDraft, useGymStore } from '@/lib/store/gym-store'
import { ConfirmDeleteModal } from './modals/confirm-delete-modal'
import { useT } from '@/lib/i18n'
import { AdminDataTable, type AdminDataTableColumn } from '@/components/ui/admin-data-table'
import { toCsv } from '@/lib/csv'
import { downloadBlob } from '@/lib/download'
import { toast } from 'sonner'

// Backend export cap.
const EXPORT_LIMIT = 5000

const PER_PAGE = 10

// Header click cycles A→Z, Z→A, then back to the default (newest first).
const COLUMN_SORT: Partial<Record<string, [AdminGymSort, AdminGymSort]>> = {
  name: ['name_asc', 'name_desc'],
  owner: ['owner_asc', 'owner_desc'],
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
  const [sortValue, setSortValue] = useState<AdminGymSort>('newest')
  const [statusFilter, setStatusFilter] = useState<AdminGymStatusFilter | null>(null)
  const [currentPage, setCurrentPage] = useState(1)

  // Selection states
  const [selected, setSelected] = useState<Map<number, AdminGymListItem>>(new Map())
  // Header checkbox selects every gym matching the filters without loading them.
  const [allMatching, setAllMatching] = useState(false)

  // Export modal state
  const [exportModalOpen, setExportModalOpen] = useState(false)

  const debouncedQuery = useDebouncedValue(query.trim())

  const gymsQuery = useAdminGymsQuery({
    query: debouncedQuery || undefined,
    status: statusFilter ?? undefined,
    sort: sortValue,
    page: currentPage,
    pageSize: PER_PAGE,
  })

  // Clear selections when page or search/sort filters change
  useEffect(() => {
    setSelected(new Map())
    setAllMatching(false)
  }, [currentPage, debouncedQuery, sortValue, statusFilter])

  const listFilters = { query: debouncedQuery || undefined, status: statusFilter ?? undefined, sort: sortValue }
  const gyms = gymsQuery.data?.items ?? []
  const total = gymsQuery.data?.total ?? 0

  const allOnPage = allMatching || (gyms.length > 0 && gyms.every((gym) => selected.has(gym.id)))
  const selectedList = Array.from(selected.values())
  const selectedCount = allMatching ? total : selected.size

  function clearSelection() {
    setSelected(new Map())
    setAllMatching(false)
  }

  function toggleAll() {
    if (allOnPage) clearSelection()
    else setAllMatching(true)
  }

  function toggleOne(gym: AdminGymListItem) {
    if (allMatching) {
      // Leaving "all matching" mode: keep the current page checked except this row.
      setAllMatching(false)
      setSelected(new Map(gyms.filter((g) => g.id !== gym.id).map((g) => [g.id, g])))
      return
    }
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
        sortable: true,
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
          <span className="block truncate" title={gym.fullAddress ?? undefined}>
            {gym.fullAddress || '—'}
          </span>
        ),
      },
      {
        id: 'owner',
        label: t.gyms.owner,
        defaultWidth: 180,
        minWidth: 120,
        maxWidth: 320,
        sortable: true,
        render: (gym) =>
          gym.ownerName ? (
            <span className="block truncate" title={gym.ownerName}>
              {gym.ownerName}
            </span>
          ) : (
            <span className="text-[#94a3b8]">—</span>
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
          ) : (
            <StatusBadge tone="danger">{t.gyms.inactive}</StatusBadge>
          ),
      },
    ],
    [t],
  )

  const sortableColumns = tableColumns.map((column) => {
    const pair = COLUMN_SORT[column.id]
    if (!pair) return column
    const [asc, desc] = pair
    return {
      ...column,
      sortState: sortValue === asc ? ('asc' as const) : sortValue === desc ? ('desc' as const) : ('none' as const),
      onSort: () => {
        setSortValue(sortValue === asc ? desc : sortValue === desc ? 'newest' : asc)
        setCurrentPage(1)
      },
    }
  })

  async function handleExecuteExport(format: ExportFormat, scope: ExportScope) {
    const all = await getAdminGymsExport(listFilters)
    const exportItems = scope === 'selected' && !allMatching ? all.filter((g) => selected.has(g.id)) : all
    if (exportItems.length === 0) return
    if (all.length >= EXPORT_LIMIT) toast.warning(`Yalnız ilk ${EXPORT_LIMIT} zal ixrac edildi (cəmi ${total}).`)

    const dateStr = new Date().toISOString().slice(0, 10)

    if (format === 'csv') {
      const headers = ['ID', 'Zal adı', 'Ana kateqoriya', 'Alt kateqoriyalar', 'Ünvan', 'Telefon', 'Email', 'Məsul şəxs', 'Status']
      const rows = exportItems.map((g) => [
        g.id,
        g.name,
        g.mainCategories.join(', ') || '-',
        g.subCategories.join(', ') || '-',
        g.fullAddress ?? '',
        g.phone ?? '',
        g.email ?? '',
        g.ownerName ?? '',
        g.status === 'ACTIVE' ? 'Aktiv' : 'Deaktiv',
      ])
      downloadBlob(`gyms_${dateStr}.csv`, '\uFEFF' + toCsv([headers, ...rows]), 'text/csv;charset=utf-8;')
    } else if (format === 'json') {
      const exportData = exportItems.map((g) => ({
        id: g.id,
        name: g.name,
        mainCategory: g.mainCategories.join(', ') || '-',
        subCategories: g.subCategories.join(', ') || '-',
        address: g.fullAddress,
        phone: g.phone ?? '',
        email: g.email ?? '',
        owner: g.ownerName,
        status: g.status,
      }))
      downloadBlob(`gyms_${dateStr}.json`, JSON.stringify(exportData, null, 2), 'application/json;charset=utf-8;')
    } else if (format === 'pdf') {
      const printWindow = window.open('', '_blank')
      if (!printWindow) return

      const formattedDate = new Date().toLocaleDateString('az-AZ')
      const rowsHtml = exportItems
        .map((g, idx) => {
          const mainCat = g.mainCategories.join(', ') || '-'
          const subCats = g.subCategories.join(', ') || '-'
          return `
          <tr style="background-color: ${idx % 2 === 0 ? '#ffffff' : '#f9fafb'}; border-bottom: 1px solid #e5e7eb;">
            <td style="padding: 10px 12px; font-size: 12px; color: #111827;">${g.id}</td>
            <td style="padding: 10px 12px; font-size: 12px; font-weight: 600; color: #111827;">${escapeHtml(g.name)}</td>
            <td style="padding: 10px 12px; font-size: 12px; color: #008799; font-weight: 500;">${escapeHtml(mainCat)}</td>
            <td style="padding: 10px 12px; font-size: 12px; color: #4b5563;">${escapeHtml(subCats)}</td>
            <td style="padding: 10px 12px; font-size: 12px; color: #374151;">${escapeHtml(g.fullAddress ?? '')}</td>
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
        <FilterMenu
          label={t.gyms.status}
          options={[
            { value: 'ACTIVE' as const, label: t.gyms.active },
            { value: 'INACTIVE' as const, label: t.gyms.inactive },
          ]}
          selected={statusFilter}
          onChange={(value) => {
            setStatusFilter(value)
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
        <div role="status" className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[12px] border border-[#f59e0b]/35 bg-[#fffbeb] px-4 py-3">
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
          columns={sortableColumns}
          rows={gyms}
          getRowId={(row) => row.id}
          isLoading={gymsQuery.isLoading}
          emptyTitle={t.common.noData}
          onRowClick={(gym) => router.push(`/gyms/${gym.id}`)}
          selectedCount={selectedCount}
          selectedLabel={t.gyms.selectedCount.replace('{count}', String(selectedCount))}
          onClearSelection={clearSelection}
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
            isRowSelected: (id) => allMatching || selected.has(Number(id)),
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
        selectedGyms={allMatching ? [] : selectedList}
        totalGymsCount={total}
        onExecuteExport={handleExecuteExport}
      />

      {gymsQuery.isError && <p className="text-sm text-red-500">{t.gyms.loadFailed}</p>}
    </div>
  )
}

