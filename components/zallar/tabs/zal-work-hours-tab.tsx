"use client";

import { useState, useMemo } from "react";
import { Pencil, Plus, Loader2 } from "lucide-react";
import { useGymWorkHours, useUpdateGymWorkHours } from "@/lib/query/gym-query";
import { IGymWorkHoursPayload } from "@/lib/types/working-hours";
import { StepWorkingHours } from "@/components/gyms/wizard/step-working-hours";
import { cn } from "@/lib/utils";
import { SuccessAnimationModal } from "@/components/ui/success-animation-modal";
import { useI18nStore } from "@/lib/i18n";
import { CategoryHoursSection } from "@/components/gyms/category-offerings/category-hours-section";

type GenderTab = "generalWorkHours" | "workHoursMan" | "workHoursWoman";

type Interval = { from: string; to: string };
type Week = Record<string, Interval[]>;
type Schedule = Record<GenderTab, Week>;
const GENDERS: GenderTab[] = ["generalWorkHours", "workHoursMan", "workHoursWoman"];

const BACKEND_DAY_MAP: Record<string, string> = {
  monday: "Monday", tuesday: "Tuesday", wednesday: "Wednesday",
  thursday: "Thursday", friday: "Friday", saturday: "Saturday", sunday: "Sunday",
};

const LOCAL_TRANSLATIONS: Record<string, Record<string, string>> = {
  AZ: {
    edit: "Düzəliş et",
    editTitle: "İş saatlarını redaktə et",
    cancel: "Ləğv et",
    closed: "Bağlı",
    addInterval: "Interval əlavə et",
    overlap: "kəsişən intervallar var",
    invalidTime: "başlanğıc və bitmə saatı fərqli olmalıdır",
    weekly: "Həftəlik cədvəl",
    title: "Zal iş saatları",
    general: "Ümumi zal",
    onlyMen: "Yalnız kişilər",
    onlyWomen: "Yalnız qadınlar",
    workHours: "İş saatları",
    add: "Əlavə et",
    noHours: "Bu zal üçün hələ iş saatı əlavə edilməyib",
    restDay: "İstirahət günü",
    restDayHint: "İstirahət günündə dərs saatları əlavə edilə bilməz",
    save: "Yadda saxla",
    loading: "İş saatları yüklənir...",
    minOneHour: "Ən azı bir iş saatı əlavə edilməlidir",
    successUpdate: "İş saatları uğurla yeniləndi!",
    errorUpdate: "İş saatları məlumatları yanlışdır",
    mon: "B.e", tue: "Ç.a", wed: "Ç", thu: "C.a", fri: "C", sat: "Ş", sun: "B",
    monday: "Bazar ertəsi", tuesday: "Çərşənbə axşamı", wednesday: "Çərşənbə",
    thursday: "Cümə axşamı", friday: "Cümə", saturday: "Şənbə", sunday: "Bazar"
  },
  EN: {
    edit: "Edit",
    editTitle: "Edit working hours",
    cancel: "Cancel",
    closed: "Closed",
    addInterval: "Add interval",
    overlap: "has overlapping intervals",
    invalidTime: "start and end time must differ",
    weekly: "Weekly schedule",
    title: "Gym Working Hours",
    general: "General Gym",
    onlyMen: "Men Only",
    onlyWomen: "Women Only",
    workHours: "Working Hours",
    add: "Add Time",
    noHours: "No working hours have been added for this gym yet",
    restDay: "Rest Day",
    restDayHint: "Class hours cannot be added on a rest day",
    save: "Save",
    loading: "Loading working hours...",
    minOneHour: "At least one working hour must be added",
    successUpdate: "Working hours updated successfully!",
    errorUpdate: "Working hours data is invalid",
    mon: "Mon", tue: "Tue", wed: "Wed", thu: "Thu", fri: "Fri", sat: "Sat", sun: "Sun",
    monday: "Monday", tuesday: "Tuesday", wednesday: "Wednesday",
    thursday: "Thursday", friday: "Friday", saturday: "Saturday", sunday: "Sunday"
  },
  RU: {
    edit: "Редактировать",
    editTitle: "Редактировать часы работы",
    cancel: "Отмена",
    closed: "Закрыто",
    addInterval: "Добавить интервал",
    overlap: "есть пересекающиеся интервалы",
    invalidTime: "время начала и окончания должно отличаться",
    weekly: "Недельное расписание",
    title: "Часы работы зала",
    general: "Общий зал",
    onlyMen: "Только мужчины",
    onlyWomen: "Только женщины",
    workHours: "Часы работы",
    add: "Добавить",
    noHours: "Часы работы для этого зала еще не добавлены",
    restDay: "Выходной день",
    restDayHint: "Часы занятий не могут быть добавлены в выходной день",
    save: "Сохранить",
    loading: "Загрузка часов работы...",
    minOneHour: "Необходимо добавить как минимум один рабочий час",
    successUpdate: "Часы работы успешно обновлены!",
    errorUpdate: "Данные часов работы недействительны",
    mon: "Пн", tue: "Вт", wed: "Ср", thu: "Чт", fri: "Пт", sat: "Сб", sun: "Вс",
    monday: "Понедельник", tuesday: "Вторник", wednesday: "Среда",
    thursday: "Четверг", friday: "Пятница", saturday: "Суббота", sunday: "Воскресенье"
  }
};

const DAYS_ORDER = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];

const formatToHHmm = (timeVal: any): string => {
  if (!timeVal) return "";
  if (Array.isArray(timeVal)) {
    const hours = timeVal[0] ?? 0;
    const minutes = timeVal[1] ?? 0;
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
  }
  const timeStr = String(timeVal);
  let isPM = timeStr.toLowerCase().includes("pm");
  let isAM = timeStr.toLowerCase().includes("am");
  let cleanTime = timeStr.replace(/(am|pm)/i, "").trim();
  const parts = cleanTime.split(":");
  if (parts.length >= 2) {
    let hours = parseInt(parts[0], 10);
    let minutes = parseInt(parts[1], 10);
    if (isPM && hours < 12) hours += 12;
    if (isAM && hours === 12) hours = 0;
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
  }
  return timeStr;
};

const resolveDayKey = (period: string): string => {
  if (!period) return "";
  const normalized = period.trim().toLowerCase();
  
  if (DAYS_ORDER.includes(normalized)) {
    return normalized;
  }
  
  for (const lang of Object.keys(LOCAL_TRANSLATIONS)) {
    const translations = LOCAL_TRANSLATIONS[lang];
    for (const key of DAYS_ORDER) {
      if (translations[key] && translations[key].toLowerCase() === normalized) {
        return key;
      }
    }
  }
  
  return normalized;
};

const emptyWeek = (): Week => Object.fromEntries(DAYS_ORDER.map((d) => [d, []]));

const toSchedule = (data: any): Schedule => {
  const out = { generalWorkHours: emptyWeek(), workHoursMan: emptyWeek(), workHoursWoman: emptyWeek() } as Schedule;
  for (const g of GENDERS) {
    for (const s of data?.[g] ?? []) {
      const day = resolveDayKey(s.period);
      if (out[g][day]) out[g][day].push({ from: formatToHHmm(s.from), to: formatToHHmm(s.to) });
    }
    for (const d of DAYS_ORDER) out[g][d].sort((a, b) => a.from.localeCompare(b.from));
  }
  return out;
};

function Segmented({ options, value, onChange }: { options: { value: string; label: string }[]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="inline-flex w-fit max-w-full flex-wrap gap-0.5 rounded-lg bg-[#f1f5f9] p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={cn(
            "h-8 cursor-pointer rounded-md px-3 text-[13px] font-medium transition-colors",
            o.value === value ? "bg-white text-[#0f172a] shadow-[0_1px_2px_rgba(15,23,42,0.08)]" : "text-[#64748b] hover:text-[#0f172a]",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

interface ZalWorkHoursTabProps {
  gymId: string | number;
}

export function ZalWorkHoursTab({ gymId }: ZalWorkHoursTabProps) {
  const selectedLang = useI18nStore((s) => s.locale) || "AZ";
  const lt = LOCAL_TRANSLATIONS[selectedLang] || LOCAL_TRANSLATIONS.AZ;
  const dayNames: Record<string, string> = Object.fromEntries(DAYS_ORDER.map((d) => [d, lt[d]]));
  const genderOptions = [
    { value: "generalWorkHours", label: lt.general },
    { value: "workHoursMan", label: lt.onlyMen },
    { value: "workHoursWoman", label: lt.onlyWomen },
  ];

  const { data: gymWorkHours, isLoading } = useGymWorkHours(gymId);
  const updateWorkHours = useUpdateGymWorkHours();
  const saved = useMemo(() => toSchedule(gymWorkHours), [gymWorkHours]);

  const [view, setView] = useState<GenderTab>("generalWorkHours");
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

  const usedGenders = GENDERS.filter((g) => DAYS_ORDER.some((d) => saved[g][d].length > 0));
  const viewOptions = genderOptions.filter((o) => usedGenders.includes(o.value as GenderTab));
  const shown: GenderTab = usedGenders.includes(view) ? view : usedGenders[0] ?? "generalWorkHours";
  const isRest = (d: string) => GENDERS.every((g) => saved[g][d].length === 0);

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
      {editing ? (
        <div className="w-full rounded-xl border border-[#ececed] bg-white p-5 sm:p-6">
          <StepWorkingHours initial={gymWorkHours} onSubmit={save} onCancel={() => setEditing(false)} />
        </div>
      ) : (
      <section className="flex w-full flex-col gap-4 rounded-xl border border-[#ececed] bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-[15px] font-semibold text-[#0f172a]">{lt.weekly}</h3>
          <div className="flex flex-wrap items-center gap-2">
            {viewOptions.length > 1 ? <Segmented options={viewOptions} value={shown} onChange={(v) => setView(v as GenderTab)} /> : null}
            <button type="button" onClick={() => setEditing(true)} className="fn-control">
              {usedGenders.length ? <Pencil size={14} /> : <Plus size={14} />}
              <span>{usedGenders.length ? lt.edit : lt.add}</span>
            </button>
          </div>
        </div>

        {usedGenders.length === 0 ? (
          <p className="rounded-lg border border-dashed border-[#e2e8f0] py-10 text-center text-sm text-[#64748b]">{lt.noHours}</p>
        ) : (
          <dl className="divide-y divide-[#f1f5f9]">
            {DAYS_ORDER.map((d) => {
              const list = saved[shown][d];
              return (
                <div key={d} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <dt className="text-sm text-[#0f172a]">{dayNames[d]}</dt>
                  <dd className="flex flex-wrap justify-end gap-1.5">
                    {list.length ? (
                      list.map((i, k) => (
                        <span key={k} className="rounded-md bg-[#f1f5f9] px-2 py-1 text-[13px] tabular-nums text-[#0f172a]">
                          {i.from} – {i.to}
                        </span>
                      ))
                    ) : (
                      <span className={cn("text-[13px]", isRest(d) ? "text-[#c62a2f]" : "text-[#94a3b8]")}>
                        {isRest(d) ? lt.restDay : lt.closed}
                      </span>
                    )}
                  </dd>
                </div>
              );
            })}
          </dl>
        )}
      </section>

      )}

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
