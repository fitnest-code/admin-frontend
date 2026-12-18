"use client";

import { TablePagination } from '@/components/ui/table-pagination'
import { Plus, Trash2 } from "lucide-react";
import { AddTrainerModal } from "../modals/add-trainer-modal";
import { EditTrainerModal } from "../modals/edit-trainer-modal";
import { useState, useMemo, useEffect } from "react";
import { useGymStore } from "@/lib/store/gym-store";
import { useGymTrainers, useDeleteTrainer } from "@/lib/query/gym-query";
import { toast } from "sonner";
import { ConfirmDeleteModal } from "../modals/confirm-delete-modal";
import { SuccessAnimationModal } from "@/components/ui/success-animation-modal";
import { useI18nStore } from "@/lib/i18n";
import { AdminDataTable, type AdminDataTableColumn } from "@/components/ui/admin-data-table";
import { ListSearch } from "@/components/ui/list-toolbar";
import { ITrainer } from "@/lib/types/gym";

const LOCAL_TRANSLATIONS: Record<string, Record<string, string>> = {
  AZ: {
    searchEmpty: "Axtarışa uyğun məşqçi yoxdur",
    searchEmptyHint: "Ad, telefon, email, peşə və ya ID ilə yoxlayın",
    edit: "Düzəliş et",
    selected: "seçildi",
    deleteSelected: "Sil",
    deleted: "məşqçi silindi",
    errorOccurred: "Xəta baş verdi",
    searchPlaceholder: "Ad, telefon, email, peşə və ya ID",
    addTrainer: "Məşqçi əlavə et",
    loading: "Məşqçilər yüklənir...",
    noTrainers: "Hələ ki, məşqçi yoxdur",
    noTrainersHint: "Yeni məşqçi əlavə etmək üçün yuxarıdakı düyməni sıxın",
    nameSurname: "Ad / Soyad",
    phone: "Telefon",
    email: "Email",
    details: "Ətraflı",
    unknown: "Bilinmir",
    trainer: "Məşqçi",
    viewDetails: "Məlumatlara bax",
    deleteTrainer: "Məşqçini sil",
    noTrainerFound: "Məşqçi tapılmadı",
  },
  EN: {
    searchEmpty: "No trainer matches the search",
    searchEmptyHint: "Try a name, phone, email, profession or ID",
    edit: "Edit",
    selected: "selected",
    deleteSelected: "Delete",
    deleted: "trainers deleted",
    errorOccurred: "An error occurred",
    searchPlaceholder: "Name, phone, email, profession or ID",
    addTrainer: "Add Trainer",
    loading: "Loading trainers...",
    noTrainers: "No trainers yet",
    noTrainersHint: "Click the button above to add a new trainer",
    nameSurname: "Name / Surname",
    phone: "Phone",
    email: "Email",
    details: "Details",
    unknown: "Unknown",
    trainer: "Trainer",
    viewDetails: "View details",
    deleteTrainer: "Delete trainer",
    noTrainerFound: "No trainer found",
  },
  RU: {
    searchEmpty: "Тренер по запросу не найден",
    searchEmptyHint: "Попробуйте имя, телефон, email, профессию или ID",
    edit: "Редактировать",
    selected: "выбрано",
    deleteSelected: "Удалить",
    deleted: "тренеров удалено",
    errorOccurred: "Произошла ошибка",
    searchPlaceholder: "Имя, телефон, email, профессия или ID",
    addTrainer: "Добавить тренера",
    loading: "Загрузка тренеров...",
    noTrainers: "Тренеров пока нет",
    noTrainersHint: "Нажмите кнопку выше, чтобы добавить нового тренера",
    nameSurname: "Имя / Фамилия",
    phone: "Телефон",
    email: "Email",
    details: "Подробнее",
    unknown: "Неизвестно",
    trainer: "Тренер",
    viewDetails: "Посмотреть данные",
    deleteTrainer: "Удалить тренера",
    noTrainerFound: "Тренер не найден",
  },
};

// shortcut: loads up to 100 trainers per gym and searches/pages in the browser (the API has no search); add a server-side search param if a gym ever has more.
const FETCH_LIMIT = 100;
const PAGE_SIZE = 10;

const fold = (v: unknown) =>
  String(v ?? "")
    .replace(/İ/g, "i").replace(/I/g, "ı")
    .toLocaleLowerCase("az")
    .replace(/ı/g, "i").replace(/ə/g, "e").replace(/ö/g, "o").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ç/g, "c").replace(/ğ/g, "g");
const digits = (v: unknown) => String(v ?? "").replace(/\D/g, "");
const trainerId = (t: ITrainer) => String(t.trainer_id ?? (t as { id?: unknown }).id ?? "");
const fullName = (t: ITrainer) => [t.name, t.surname].filter(Boolean).join(" ");
const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("") || "?";

export function TrainersTab() {
  const [showAdd, setShowAdd] = useState(false);
  const [showDetails, setShowDetails] = useState<ITrainer | null>(null);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [pendingDelete, setPendingDelete] = useState<string[] | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [modalConfig, setModalConfig] = useState<{ isOpen: boolean; message: string; type: "success" | "error" }>({
    isOpen: false,
    message: "",
    type: "success",
  });

  const locale = useI18nStore((s) => s.locale);
  const lt = LOCAL_TRANSLATIONS[locale] || LOCAL_TRANSLATIONS.AZ;
  const { gymId } = useGymStore();

  const { data: apiData, isLoading } = useGymTrainers(gymId || "", { page: 1, pageSize: FETCH_LIMIT, sort_dir: "DESC" });
  const { mutateAsync: deleteTrainer } = useDeleteTrainer();

  const all: ITrainer[] = useMemo(() => apiData?.items ?? [], [apiData]);
  const filtered = useMemo(() => {
    const q = fold(query.trim());
    if (!q) return all;
    const qDigits = digits(q);
    return all.filter((t) => {
      const text = fold([trainerId(t), fullName(t), t.email, t.profession?.name].join(" "));
      return text.includes(q) || (qDigits.length >= 3 && digits(t.phone).includes(qDigits));
    });
  }, [all, query]);
  const rows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  // Selection belongs to one result set.
  useEffect(() => setSelected(new Set()), [query, page, gymId]);

  const runDelete = async () => {
    if (!gymId || !pendingDelete) return;
    setDeleting(true);
    let ok = 0;
    try {
      for (const id of pendingDelete) {
        await deleteTrainer({ gymId: Number(gymId), trainerId: id });
        ok++;
      }
      setModalConfig({ isOpen: true, message: ok === 1 ? "Məşqçi uğurla silindi!" : `${ok} ${lt.deleted}`, type: "success" });
    } catch (err: any) {
      setModalConfig({ isOpen: true, message: err?.response?.data?.message || err?.message || lt.errorOccurred, type: "error" });
    } finally {
      setDeleting(false);
      setPendingDelete(null);
      setSelected(new Set());
      if (ok >= rows.length && page > 1) setPage(page - 1);
    }
  };

  const columns: AdminDataTableColumn<ITrainer>[] = useMemo(
    () => [
      {
        id: "id",
        label: "ID",
        defaultWidth: 80,
        minWidth: 64,
        maxWidth: 120,
        render: (t) => <span className="tabular-nums text-[#64748b]">{trainerId(t)}</span>,
      },
      {
        id: "name",
        label: lt.nameSurname,
        defaultWidth: 280,
        minWidth: 160,
        maxWidth: 420,
        flex: true,
        render: (t) => {
          const name = fullName(t) || lt.unknown;
          const pic = t.picture ? (t.picture.startsWith("http") ? t.picture : `/api/v1/media/stream/${t.picture}`) : null;
          return (
            <span className="flex min-w-0 items-center gap-3">
              {pic ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={pic} alt="" className="size-8 shrink-0 rounded-full object-cover" />
              ) : (
                <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#00b4cc]/[0.13] text-[11px] font-semibold text-[#007a85]">
                  {initials(name)}
                </span>
              )}
              <span className="flex min-w-0 flex-col leading-tight">
                <span className="truncate" title={name}>{name}</span>
                <span className="truncate text-[11px] text-muted-foreground">{t.profession?.name || lt.trainer}</span>
              </span>
            </span>
          );
        },
      },
      {
        id: "phone",
        label: lt.phone,
        defaultWidth: 170,
        minWidth: 120,
        maxWidth: 240,
        render: (t) => <span className="block truncate tabular-nums">{t.phone || <span className="text-[#94a3b8]">—</span>}</span>,
      },
      {
        id: "email",
        label: lt.email,
        defaultWidth: 240,
        minWidth: 120,
        maxWidth: 360,
        flex: true,
        render: (t) => <span className="block truncate">{t.email || <span className="text-[#94a3b8]">—</span>}</span>,
      },
    ],
    [lt],
  );

  const ids = rows.map(trainerId);
  const allOnPage = ids.length > 0 && ids.every((id) => selected.has(id));
  const addButton = (
    <button
      type="button"
      onClick={() => setShowAdd(true)}
      className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-[6px] bg-[#00B4CC] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#008799]"
    >
      <Plus size={15} />
      {lt.addTrainer}
    </button>
  );
  const searching = query.trim().length > 0;
  const deleteName =
    pendingDelete?.length === 1
      ? fullName(all.find((t) => trainerId(t) === pendingDelete[0]) ?? ({} as ITrainer)) || lt.trainer
      : `${pendingDelete?.length ?? 0} ${lt.trainer.toLowerCase()}`;

  return (
    <div className="flex w-full flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <ListSearch value={query} onChange={(v) => { setQuery(v); setPage(1); }} placeholder={lt.searchPlaceholder} />
        {addButton}
      </div>

      <AdminDataTable
        storageKey="gym-trainers-v2"
        columns={columns}
        rows={rows}
        getRowId={trainerId}
        isLoading={isLoading}
        emptyTitle={searching ? lt.searchEmpty : lt.noTrainers}
        emptyDescription={searching ? lt.searchEmptyHint : lt.noTrainersHint}
        emptyAction={searching ? undefined : addButton}
        onRowClick={(t) => setShowDetails(t)}
        selectedCount={selected.size}
        selectedLabel={`${selected.size} ${lt.selected}`}
        onClearSelection={() => setSelected(new Set())}
        selectionActions={
          <button type="button" onClick={() => setPendingDelete(Array.from(selected))} className="fn-control is-danger">
            <Trash2 size={14} />
            {lt.deleteSelected}
          </button>
        }
        selection={{
          headerChecked: allOnPage,
          headerIndeterminate: !allOnPage && ids.some((id) => selected.has(id)),
          onToggleAll: () => setSelected(allOnPage ? new Set() : new Set(ids)),
          isRowSelected: (id) => selected.has(String(id)),
          onToggleRow: (id) =>
            setSelected((prev) => {
              const next = new Set(prev);
              if (!next.delete(String(id))) next.add(String(id));
              return next;
            }),
        }}
      />

      {!isLoading && filtered.length > PAGE_SIZE ? (
        <TablePagination total={filtered.length} page={page} perPage={PAGE_SIZE} onChange={setPage} />
      ) : null}

      {showAdd && <AddTrainerModal onClose={() => setShowAdd(false)} isDashboard={true} />}
      {showDetails && <EditTrainerModal trainer={showDetails} index={0} isDashboard={true} onClose={() => setShowDetails(null)} />}
      {pendingDelete !== null && (
        <ConfirmDeleteModal name={deleteName} onConfirm={runDelete} onCancel={() => setPendingDelete(null)} isLoading={deleting} />
      )}
      <SuccessAnimationModal
        isOpen={modalConfig.isOpen}
        onClose={() => setModalConfig((prev) => ({ ...prev, isOpen: false }))}
        message={modalConfig.message}
        type={modalConfig.type}
      />
    </div>
  );
}
