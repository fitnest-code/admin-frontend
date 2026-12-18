"use client";

import { useState } from "react";
import { Plus, Trash2, Users } from "lucide-react";
import Image from "next/image";
import { useGymStore } from "@/lib/store/gym-store";
import { useValidateGymStep2 } from "@/lib/query/gym-query";
import { toast } from "sonner";
import { AddTrainerModal } from "../modals/add-trainer-modal";
import { EditTrainerModal } from "../modals/edit-trainer-modal";
import { AdminDataTable, type AdminDataTableColumn } from "@/components/ui/admin-data-table";
import { displayAzPhone } from "@/lib/phone";
import { EmptyBox, PRIMARY_BUTTON, StepFooter, StepHeader } from "./wizard-ui";

export function StepTrainers({ onNext }: { onNext: () => void }) {
  const [showAdd, setShowAdd] = useState(false);
  const [editingTrainer, setEditingTrainer] = useState<{ trainer: any, index: number } | null>(null);
  
  const { step2Trainers, removeStep2Trainer } = useGymStore();
  const validateStep2 = useValidateGymStep2();

  const handleNext = async () => {
    const missingPhotos = step2Trainers.filter((t) => !t.photo).length;
    if (missingPhotos) {
      return toast.error(`${missingPhotos} məşqçinin şəklini yenidən seçin (sətrə klikləyin)`);
    }
    if (step2Trainers.length === 0) {
      onNext();
      return;
    }

    try {
      const formData = new FormData();
      step2Trainers.forEach((t) => {
        formData.append("names", t.name);
        formData.append("surnames", t.surname);
        formData.append("professionIds", t.professionId);
        formData.append("emails", t.email);
        formData.append("phones", t.phone);
        formData.append("lessonTypesPerTrainer", t.lessonTypeIds?.join(",") || "");
        if (t.photo) {
          formData.append("photos", t.photo);
        }
      });

      await validateStep2.mutateAsync(formData);
      onNext();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || "Məşqçi məlumatları yanlışdır");
    }
  };

  const isSaving = validateStep2.isPending;

  const rows = step2Trainers.map((trainer, index) => ({ ...trainer, index }));
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const allSelected = rows.length > 0 && selected.size === rows.length;

  const toggleRow = (index: number) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (!next.delete(index)) next.add(index);
      return next;
    });

  const removeSelected = () => {
    // Highest index first, so the ones still to remove keep their positions.
    [...selected].sort((a, b) => b - a).forEach((index) => removeStep2Trainer(index));
    setSelected(new Set());
  };
  type Row = (typeof rows)[number];

  const columns: AdminDataTableColumn<Row>[] = [
    {
      id: "name",
      label: "Ad / Soyad",
      defaultWidth: 260,
      minWidth: 180,
      maxWidth: 420,
      flex: true,
      render: (t) => (
        <div className="flex min-w-0 items-center gap-3">
          <span className="relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-[6px] bg-[#f4f8fa] text-[12px] font-semibold text-[#64748b]">
            {t.preview ? <Image src={t.preview} fill alt="" className="object-cover" /> : `${t.name[0] ?? ""}${t.surname[0] ?? ""}`}
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="truncate font-medium text-[#14234b]">{t.name} {t.surname}</span>
            {t.professionName && !t.professionName.startsWith("Dərs növü seçin") ? <span className="truncate text-[12px] text-[#64748b]">{t.professionName}</span> : null}
            {!t.photo ? <span className="text-[12px] font-medium text-[#c62a2f]">Şəkli yenidən seçin</span> : null}
          </span>
        </div>
      ),
    },
    {
      id: "phone",
      label: "Telefon",
      defaultWidth: 170,
      minWidth: 140,
      maxWidth: 240,
      render: (t) => (t.phone ? <span className="whitespace-nowrap tabular-nums">{displayAzPhone(t.phone)}</span> : <span className="text-[#94a3b8]">—</span>),
    },
    {
      id: "email",
      label: "E-poçt",
      defaultWidth: 220,
      minWidth: 140,
      maxWidth: 360,
      flex: true,
      render: (t) => (t.email ? <span className="block truncate" title={t.email}>{t.email}</span> : <span className="text-[#94a3b8]">—</span>),
    },
  ];

  return (
    <div className="flex min-h-[420px] flex-col gap-6">
      <StepHeader
        title="Məşqçilər"
        hint="Zalda dərs keçən məşqçiləri əlavə edin. Bu addımı boş da keçə bilərsiniz."
        action={
          <button type="button" onClick={() => setShowAdd(true)} className={PRIMARY_BUTTON}>
            Məşqçi əlavə et
            <Plus size={16} />
          </button>
        }
      />

      {step2Trainers.length === 0 ? (
        <EmptyBox icon={<Users size={28} />} text="Hələ ki məşqçi əlavə edilməyib" />
      ) : (
        <AdminDataTable
          storageKey="gym-wizard-trainers"
          columns={columns}
          rows={rows}
          getRowId={(t) => t.index}
          onRowClick={(t) => setEditingTrainer({ trainer: t, index: t.index })}
          selection={{
            headerChecked: allSelected,
            headerIndeterminate: selected.size > 0 && !allSelected,
            onToggleAll: () => setSelected(allSelected ? new Set() : new Set(rows.map((t) => t.index))),
            isRowSelected: (id) => selected.has(Number(id)),
            onToggleRow: (id) => toggleRow(Number(id)),
          }}
          selectedCount={selected.size}
          selectedLabel={`${selected.size} məşqçi seçildi`}
          onClearSelection={() => setSelected(new Set())}
          selectionActions={
            <button type="button" onClick={removeSelected} className="fn-control is-danger">
              <Trash2 size={15} />
              <span>Sil</span>
            </button>
          }
        />
      )}

      <StepFooter
        onReset={() => {
          const { resetStep2Trainers } = useGymStore.getState();
          resetStep2Trainers();
          setSelected(new Set());
        }}
        onNext={handleNext}
        busy={isSaving}
      />

      {showAdd && <AddTrainerModal onClose={() => setShowAdd(false)} />}
      {editingTrainer && (
        <EditTrainerModal
          trainer={editingTrainer.trainer}
          index={editingTrainer.index}
          onClose={() => setEditingTrainer(null)}
        />
      )}
    </div>
  );
}
