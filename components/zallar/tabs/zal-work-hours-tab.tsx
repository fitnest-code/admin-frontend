"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { useGymWorkHours, useUpdateGymWorkHours } from "@/lib/query/gym-query";
import { IGymWorkHoursPayload } from "@/lib/types/working-hours";
import { SuccessAnimationModal } from "@/components/ui/success-animation-modal";
import { useI18nStore } from "@/lib/i18n";
import { CategoryHoursSection } from "@/components/gyms/category-offerings/category-hours-section";
import { StepWorkingHours } from "@/components/gyms/wizard/step-working-hours";

const LOCAL_TRANSLATIONS: Record<string, Record<string, string>> = {
  AZ: { loading: "İş saatları yüklənir...", successUpdate: "İş saatları uğurla yeniləndi!", errorUpdate: "İş saatları məlumatları yanlışdır" },
  EN: { loading: "Loading working hours...", successUpdate: "Working hours updated successfully!", errorUpdate: "Working hours data is invalid" },
  RU: { loading: "Загрузка часов работы...", successUpdate: "Часы работы успешно обновлены!", errorUpdate: "Данные часов работы недействительны" },
};

/** Zal > İş saatları: saved hours read-only; Düzəliş et opens the create-flow editor. */
export function ZalWorkHoursTab({ gymId }: { gymId: string | number }) {
  const lt = LOCAL_TRANSLATIONS[useI18nStore((s) => s.locale) || "AZ"] || LOCAL_TRANSLATIONS.AZ;
  const { data: gymWorkHours, isLoading, dataUpdatedAt } = useGymWorkHours(gymId);
  const updateWorkHours = useUpdateGymWorkHours();
  const [resetKey, setResetKey] = useState(0);
  const [editing, setEditing] = useState(false);
  const [result, setResult] = useState<{ open: boolean; message: string; type: "success" | "error" }>({ open: false, message: "", type: "success" });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24 text-[#94a3b8]">
        <Loader2 className="mr-2 animate-spin text-[#00B4CC]" />
        <span>{lt.loading}</span>
      </div>
    );
  }

  const save = async (payload: IGymWorkHoursPayload) => {
    try {
      await updateWorkHours.mutateAsync({ gymId, payload: { ...payload, gymId: Number(gymId) } });
      setEditing(false);
      setResult({ open: true, message: lt.successUpdate, type: "success" });
    } catch (e: any) {
      setResult({ open: true, message: e?.response?.data?.message || e?.message || lt.errorUpdate, type: "error" });
    }
  };

  const parsedGymId = gymId != null ? Number(gymId) : 0;

  return (
    <div className="flex flex-col gap-5">
      <div className="w-full rounded-xl border border-[#ececed] bg-white p-5 sm:p-6">
        {/* Remounts after each save or Ləğv et, so the editor starts from the saved hours. */}
        <StepWorkingHours
          key={`${dataUpdatedAt}-${resetKey}`}
          initial={gymWorkHours}
          readOnly={!editing}
          onEdit={() => setEditing(true)}
          onSubmit={save}
          onCancel={() => {
            setEditing(false);
            setResetKey((k) => k + 1);
          }}
        />
      </div>
      <SuccessAnimationModal
        isOpen={result.open}
        onClose={() => setResult((r) => ({ ...r, open: false }))}
        message={result.message}
        type={result.type}
      />
      {parsedGymId > 0 ? <CategoryHoursSection gymId={parsedGymId} /> : null}
    </div>
  );
}
