'use client'

import { TablePagination } from '@/components/ui/table-pagination'
import { useState, useEffect, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import { Plus, Loader2, Eye, Trash2 } from 'lucide-react'
import { STORE_SORT_OPTIONS } from '@/lib/stores-data'
import { useAdminStoresQuery, type AdminStoreSort, type AdminStoreListItem } from '@/modules/stores'
import { ConfirmDeleteModal } from '../gyms/modals/confirm-delete-modal'
import { SuccessAnimationModal } from '@/components/ui/success-animation-modal'
import { useDeleteStore } from '@/lib/query/store-query'
import { RowActionsMenu } from '@/components/ui/row-actions-menu'
import { ListSearch, SortMenu } from '@/components/ui/list-toolbar'
import { AdminDataTable, type AdminDataTableColumn } from '@/components/ui/admin-data-table'

const PAGE_SIZE = 10

// ── Main Component ────────────────────────────────────────────────────────────
export function StoresList() {
  const router = useRouter()
  const deleteStoreMutation = useDeleteStore()
  
  // State-lər
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [sortBy, setSortBy] = useState<AdminStoreSort>('newest')
  const [page, setPage] = useState(1)
  const [deleteId, setDeleteId] = useState<number | null>(null)
  const [selected, setSelected] = useState<Map<number, AdminStoreListItem>>(new Map())

  const [modalConfig, setModalConfig] = useState<{ isOpen: boolean; message: string; type: "success" | "error" }>({
    isOpen: false,
    message: "",
    type: "success",
  })

  // Axtarış üçün Debounce (Backend-i yormamaq üçün)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim())
      setPage(1) 
    }, 400)
    return () => window.clearTimeout(timer)
  }, [search])

  // Real API İnteqrasiyası (GET /api/v1/admin/stores/list)
  const { data, isLoading, isError, isFetching } = useAdminStoresQuery({
    query: debouncedSearch || undefined,
    sort: sortBy,
    page,
    pageSize: PAGE_SIZE,
  })

  // Backend-dən gələn data
  const stores = data?.items ?? []
  const total = data?.total ?? 0

  // A new search or sort is a new list: start the selection over.
  useEffect(() => setSelected(new Map()), [debouncedSearch, sortBy])

  const allOnPage = stores.length > 0 && stores.every((s) => selected.has(s.id))
  const someOnPage = stores.some((s) => selected.has(s.id))

  function toggleAll() {
    setSelected((prev) => {
      const next = new Map(prev)
      stores.forEach((s) => (allOnPage ? next.delete(s.id) : next.set(s.id, s)))
      return next
    })
  }

  function toggleOne(id: number) {
    const store = stores.find((s) => s.id === id)
    if (!store) return
    setSelected((prev) => {
      const next = new Map(prev)
      if (!next.delete(id)) next.set(id, store)
      return next
    })
  }

  function exportSelected() {
    const cell = (v: string) => `"${String(v ?? '').replace(/"/g, '""')}"`
    const rows = [['Mağaza adı', 'Ünvan', 'Telefon nömrəsi'], ...Array.from(selected.values(), (s) => [s.name, s.fullAddress, s.phone])]
    const url = URL.createObjectURL(new Blob(['\uFEFF' + rows.map((r) => r.map(cell).join(',')).join('\n')], { type: 'text/csv;charset=utf-8;' }))
    const link = Object.assign(document.createElement('a'), { href: url, download: `stores_${new Date().toISOString().slice(0, 10)}.csv` })
    link.click()
    URL.revokeObjectURL(url)
  }

  const columns: AdminDataTableColumn<AdminStoreListItem>[] = useMemo(
    () => [
      {
        id: 'name',
        label: 'Mağaza adı',
        defaultWidth: 200,
        minWidth: 140,
        maxWidth: 360,
        flex: true,
        render: (store) => (
          <span className="block truncate" title={store.name}>
            {store.name}
          </span>
        ),
      },
      {
        id: 'address',
        label: 'Ünvan',
        defaultWidth: 260,
        minWidth: 160,
        maxWidth: 480,
        flex: true,
        render: (store) => (
          <span className="block truncate" title={store.fullAddress}>
            {store.fullAddress}
          </span>
        ),
      },
      {
        id: 'phone',
        label: 'Telefon nömrəsi',
        defaultWidth: 180,
        minWidth: 120,
        maxWidth: 280,
        render: (store) => (
          <span className="block truncate" title={store.phone}>
            {store.phone}
          </span>
        ),
      },
      {
        id: 'actions',
        label: 'Ətraflı',
        defaultWidth: 88,
        minWidth: 72,
        maxWidth: 120,
        reorderable: false,
        hideable: false,
        render: (store) => (
          <RowActionsMenu
            label="Ətraflı seçimlər"
            actions={[
              { label: 'Detallı bax', icon: Eye, onSelect: () => router.push(`/stores/${store.id}`) },
              { label: 'Sil', icon: Trash2, onSelect: () => setDeleteId(store.id), danger: true },
            ]}
          />
        ),
      },
    ],
    [router],
  )

  function handleDelete() {
    if (!deleteId) return
    deleteStoreMutation.mutate(deleteId, {
      onSuccess: () => {
        setDeleteId(null)
        setModalConfig({ isOpen: true, message: "Mağaza uğurla silindi!", type: "success" })
      },
      onError: (error: any) => {
        const msg = error?.message || "Mağazanı silmək mümkün olmadı"
        setModalConfig({ isOpen: true, message: msg, type: "error" })
      },
    })
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-[#111827]">Mağazalar</h1>
        {isFetching && !isLoading && <Loader2 size={18} className="animate-spin text-[#00B4CC]" />}
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3">
        <ListSearch value={search} onChange={setSearch} placeholder="Mağaza adı, Şəhər, Ünvan axtar..." />
        <SortMenu
          title="Sırala"
          value={sortBy}
          options={STORE_SORT_OPTIONS as { value: AdminStoreSort; label: string }[]}
          onChange={(v) => {
            setSortBy(v)
            setPage(1)
          }}
        />

        <button
          onClick={() => router.push(`/stores/new`)}
          className="flex h-[40px] cursor-pointer items-center gap-2 rounded-lg bg-[#00B4CC] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#008799]"
        >
          <Plus size={15} /> Mağaza yarat
        </button>
      </div>

      <AdminDataTable
        storageKey="stores"
        columns={columns}
        rows={stores}
        getRowId={(row) => row.id}
        isLoading={isLoading}
        emptyTitle={debouncedSearch ? 'Axtarışa uyğun mağaza tapılmadı.' : 'Siyahı boşdur.'}
        onRowClick={(store) => router.push(`/stores/${store.id}`)}
        selectedCount={selected.size}
        selectedLabel={`${selected.size} mağaza seçildi`}
        onClearSelection={() => setSelected(new Map())}
        selectionActions={
          <button type="button" onClick={exportSelected} className="fn-control">
            <Image src="/export-icon.svg" width={15} height={15} alt="" />
            <span>Export</span>
          </button>
        }
        selection={{
          headerChecked: allOnPage,
          headerIndeterminate: someOnPage && !allOnPage,
          onToggleAll: toggleAll,
          isRowSelected: (id) => selected.has(Number(id)),
          onToggleRow: (id) => toggleOne(Number(id)),
        }}
      />

      {!isLoading && <TablePagination total={total} page={page} perPage={PAGE_SIZE} onChange={setPage} />}

      {isError && (
        <div className="p-3 bg-red-50 border border-red-100 rounded-lg text-red-600 text-sm text-center font-medium">
          Məlumat gətirilərkən xəta baş verdi. Zəhmət olmasa yenidən cəhd edin.
        </div>
      )}

      {deleteId !== null && (
        <ConfirmDeleteModal
          name="Mağazanı sil"
          onCancel={() => setDeleteId(null)}
          onConfirm={handleDelete}
          description="Bu mağazanı silmək istədiyinizə əminsiniz? Bu əməliyyat geri qaytarıla bilməz."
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
