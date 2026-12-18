"use client";

import { useState, useEffect } from "react";
import { Copy, Pencil, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { useGymStore } from "@/lib/store/gym-store";
import { useValidateGymStep3 } from "@/lib/query/gym-query";
import { IGymWorkHoursPayload, IWorkHour, IRestDay } from "@/lib/types/working-hours";
import { cn } from "@/lib/utils";
import { Switch } from "@/components/ui/switch";
import { SWITCH_CLASS } from "@/components/ui/status-switch";
import { dayRangeError, fromMinutes, toMinutes } from "@/lib/working-hours";
import { TimeField } from "@/components/ui/time-field";
import { StepHeader, StepFooter, CHOICE, CHOICE_ON } from "./wizard-ui";

type GenderTab = "generalWorkHours" | "workHoursMan" | "workHoursWoman";

interface SavedSlot {
  id: string;
  day: string;
  startTime: string;
  endTime: string;
}

const newId = () => Math.random().toString(36).slice(2);
const DEFAULT_RANGE = { startTime: "09:00", endTime: "22:00" };

const BACKEND_DAY_MAP: Record<string, string> = {
  monday: "Monday", tuesday: "Tuesday", wednesday: "Wednesday",
  thursday: "Thursday", friday: "Friday", saturday: "Saturday", sunday: "Sunday",
};

const DAY_SHORT_LABELS = [
  { key: "monday", label: "B.e" },
  { key: "tuesday", label: "Ç.a" },
  { key: "wednesday", label: "Ç" },
  { key: "thursday", label: "C.a" },
  { key: "friday", label: "C" },
  { key: "saturday", label: "Ş" },
  { key: "sunday", label: "B" },
];

const DAY_FULL_LABELS: Record<string, string> = {
  monday: "Bazar ertəsi", tuesday: "Çərşənbə axşamı", wednesday: "Çərşənbə",
  thursday: "Cümə axşamı", friday: "Cümə", saturday: "Şənbə", sunday: "Bazar"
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
  
  for (const key of DAYS_ORDER) {
    if (DAY_FULL_LABELS[key] && DAY_FULL_LABELS[key].toLowerCase() === normalized) {
      return key;
    }
  }
  
  return normalized;
};

// Entrance motion for edit-only controls; staggered per day row, off for reduced motion.
const ENTER = "animate-in fade-in fill-mode-both duration-300 ease-out motion-reduce:animate-none";
const stagger = (i: number) => ({ animationDelay: `${60 + i * 35}ms` });

type HoursData = Partial<Pick<IGymWorkHoursPayload, "generalWorkHours" | "workHoursMan" | "workHoursWoman">>;

/**
 * Working-hours editor. In the create wizard it validates and stores step 3; on an existing gym
 * (Zal > İş saatları > Düzəliş et) it starts from `initial` and hands the payload to `onSubmit`.
 */
export function StepWorkingHours({
  onNext,
  initial,
  onSubmit,
  onCancel,
  readOnly = false,
  onEdit,
}: {
  onNext?: () => void;
  /** Show the saved hours only; `onEdit` renders the Düzəliş et button. */
  readOnly?: boolean;
  onEdit?: () => void;
  initial?: HoursData | null;
  onSubmit?: (payload: IGymWorkHoursPayload) => Promise<void>;
  onCancel?: () => void;
}) {
  const { step3Data: storedStep3, setStep3Data } = useGymStore();
  const step3Data = onSubmit ? initial : storedStep3;
  const [mounted, setMounted] = useState(false);
  const [activeTab, setActiveTab] = useState<GenderTab>("generalWorkHours");
  // Quick fill: one set of hours for several days at once (weekdays preselected).
  const [bulkDays, setBulkDays] = useState<Set<string>>(() => new Set(DAYS_ORDER.slice(0, 5)));
  const [bulkRange, setBulkRange] = useState(DEFAULT_RANGE);

  // Map backend data back to frontend structure if exists
  const initialSlots = step3Data ? {
    generalWorkHours: (step3Data.generalWorkHours ?? []).map((s: any) => ({ ...s, day: resolveDayKey(s.period), startTime: formatToHHmm(s.from), endTime: formatToHHmm(s.to), id: Math.random().toString() })),
    workHoursMan: (step3Data.workHoursMan ?? []).map((s: any) => ({ ...s, day: resolveDayKey(s.period), startTime: formatToHHmm(s.from), endTime: formatToHHmm(s.to), id: Math.random().toString() })),
    workHoursWoman: (step3Data.workHoursWoman ?? []).map((s: any) => ({ ...s, day: resolveDayKey(s.period), startTime: formatToHHmm(s.from), endTime: formatToHHmm(s.to), id: Math.random().toString() })),
  } : {
    generalWorkHours: [],
    workHoursMan: [],
    workHoursWoman: [],
  };

  const [slots, setSlots] = useState<Record<GenderTab, SavedSlot[]>>(initialSlots);
  // Comparable form of the schedule (no ids, sorted) to tell whether anything changed.
  const signature = (all: Record<GenderTab, SavedSlot[]>) =>
    JSON.stringify((Object.keys(all) as GenderTab[]).map((g) => all[g].map((x) => `${x.day} ${x.startTime}-${x.endTime}`).sort()));
  const [baseline] = useState(() => signature(initialSlots));
  const unchanged = signature(slots) === baseline;

  const validateStep3 = useValidateGymStep3();
  const [saving, setSaving] = useState(false);

  useEffect(() => { setMounted(true); }, []);

  const handleNext = async () => {
    const totalSlots = slots.generalWorkHours.length + slots.workHoursMan.length + slots.workHoursWoman.length;
    if (totalSlots === 0) {
      return toast.error("Ən azı bir iş saatı əlavə edilməlidir");
    }

    const activeTabs = (["generalWorkHours", "workHoursMan", "workHoursWoman"] as GenderTab[]).filter(t => slots[t].length > 0);
    const broken = activeTabs.find((tab) => DAYS_ORDER.some((day) => dayRangeError(slots[tab].filter((s) => s.day === day))));
    if (broken) {
      setActiveTab(broken);
      return toast.error("Saatlarda xəta var, qırmızı ilə işarələnən günləri düzəldin");
    }

    try {
      const payload = buildPayload(activeTabs);
      if (onSubmit) {
        setSaving(true);
        try {
          await onSubmit(payload);
        } finally {
          setSaving(false);
        }
        return;
      }
      await validateStep3.mutateAsync(payload);
      setStep3Data(payload);
      onNext?.();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || error?.message || "İş saatları məlumatları yanlışdır");
    }
  };

  const isSubmitting = validateStep3.isPending || saving;

  const ALL_DAY_KEYS = DAY_SHORT_LABELS.map(d => d.key);

  const buildPayload = (activeTabs: GenderTab[]): IGymWorkHoursPayload => {
    const mapToWorkHour = (key: GenderTab): IWorkHour[] => {
      return slots[key].map(s => ({
        period: s.day ? (BACKEND_DAY_MAP[s.day] || s.day) : "",
        from: s.startTime,
        to: s.endTime,
      }));
    };

    const computeRestDays = (): IRestDay[] => {
      const allRestDays = new Set<string>();

      if (activeTabs.length > 0) {
        for (const dayKey of ALL_DAY_KEYS) {
          const hasSlotInAnyEnabled = activeTabs.some(tab => 
            slots[tab].some(s => s.day === dayKey)
          );
          if (!hasSlotInAnyEnabled) {
            allRestDays.add(dayKey);
          }
        }
      } else {
        ALL_DAY_KEYS.forEach(d => allRestDays.add(d));
      }

      return Array.from(allRestDays).map(d => ({ period: BACKEND_DAY_MAP[d] || d }));
    };

    return {
      gymId: 0, // a new gym has no id until it is created
      generalWorkHours: mapToWorkHour("generalWorkHours"),
      workHoursMan: mapToWorkHour("workHoursMan"),
      workHoursWoman: mapToWorkHour("workHoursWoman"),
      restDays: computeRestDays(),
    };
  };

  if (!mounted) return null;

  const tabSlots = slots[activeTab];
  const rangesOf = (day: string) =>
    tabSlots.filter((s) => s.day === day).sort((a, b) => a.startTime.localeCompare(b.startTime));
  const updateTab = (next: (current: SavedSlot[]) => SavedSlot[]) =>
    setSlots((prev) => ({ ...prev, [activeTab]: next(prev[activeTab]) }));

  const setDayOpen = (day: string, open: boolean) =>
    updateTab((current) => {
      if (!open) return current.filter((s) => s.day !== day);
      // A newly opened day starts with the hours of the first open day, so a week fills in a few clicks.
      const template = DAYS_ORDER.map((d) => current.filter((s) => s.day === d)).find((r) => r.length) ?? [DEFAULT_RANGE];
      return [...current, ...template.map((r) => ({ id: newId(), day, startTime: r.startTime, endTime: r.endTime }))];
    });

  const addRange = (day: string) => {
    const last = rangesOf(day).at(-1);
    const start = last ? Math.min(toMinutes(last.endTime) + 60, 23 * 60) : 9 * 60;
    updateTab((current) => [...current, { id: newId(), day, startTime: fromMinutes(start), endTime: fromMinutes(Math.min(start + 120, 23 * 60 + 59)) }]);
  };

  const updateRange = (id: string, field: "startTime" | "endTime", value: string) =>
    updateTab((current) => current.map((s) => (s.id === id ? { ...s, [field]: value } : s)));

  const removeRange = (id: string) => updateTab((current) => current.filter((s) => s.id !== id));

  const copyToAllDays = (day: string) => {
    const source = rangesOf(day);
    updateTab(() => DAYS_ORDER.flatMap((d) => source.map((r) => ({ id: newId(), day: d, startTime: r.startTime, endTime: r.endTime }))));
    toast.success(`${DAY_FULL_LABELS[day]} saatları bütün günlərə tətbiq edildi`);
  };

  const bulkError = dayRangeError([bulkRange]);
  const applyBulk = () => {
    if (bulkError || bulkDays.size === 0) return;
    updateTab((current) => [
      ...current.filter((s) => !bulkDays.has(s.day)),
      ...[...bulkDays].map((day) => ({ id: newId(), day, ...bulkRange })),
    ]);
    toast.success(`${bulkDays.size} günə ${bulkRange.startTime} – ${bulkRange.endTime} tətbiq edildi`);
  };
  const toggleBulkDay = (day: string) =>
    setBulkDays((prev) => {
      const next = new Set(prev);
      if (!next.delete(day)) next.add(day);
      return next;
    });

  const openDayCount = (tab: GenderTab) => new Set(slots[tab].map((s) => s.day)).size;

  const timeSelect = (slot: SavedSlot, field: "startTime" | "endTime", invalid: boolean) => (
    <TimeField
      value={slot[field]}
      onChange={(value) => updateRange(slot.id, field, value)}
      aria-label={`${DAY_FULL_LABELS[slot.day]} ${field === "startTime" ? "açılış" : "bağlanış"}`}
      invalid={invalid}
    />
  );

  const ICON_BUTTON =
    "flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-[4px] text-[#64748b] transition-colors hover:bg-[#f0f3f6] hover:text-[#14234b] disabled:cursor-not-allowed disabled:opacity-40";

  const resetAll = () => {
    const { resetStep3Data } = useGymStore.getState();
    resetStep3Data();
    setSlots({ generalWorkHours: [], workHoursMan: [], workHoursWoman: [] });
  };

  return (
    <div className="flex w-full flex-col gap-6 font-sans">
      <StepHeader
        title="İş saatları"
        hint={readOnly ? undefined : "Açıq olduğu günləri yandırın və saatları seçin. Kişi və ya qadınlar üçün ayrıca saatlar varsa, onları uyğun bölmədə qeyd edin."}
        action={
          readOnly && onEdit ? (
            <button type="button" onClick={onEdit} className="fn-control">
              <Pencil size={14} />
              <span>Düzəliş et</span>
            </button>
          ) : undefined
        }
      />

      <div role="tablist" aria-label="Kimlər üçün" className="grid w-full grid-cols-3 gap-2">
        {[
          { id: "generalWorkHours" as GenderTab, label: "Hamı üçün" },
          { id: "workHoursMan" as GenderTab, label: "Kişilər" },
          { id: "workHoursWoman" as GenderTab, label: "Qadınlar" },
        ].map((tab) => {
          const days = openDayCount(tab.id);
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(CHOICE, "w-full gap-2 whitespace-nowrap", activeTab === tab.id && CHOICE_ON)}
            >
              {tab.label}
              <span className={cn("rounded-[4px] px-1.5 py-0.5 text-[11.5px] font-medium tabular-nums", days ? "bg-[#00b4cc]/12 text-[#00808f]" : "bg-[#f0f3f6] text-[#94a3b8]")}>
                {days ? `${days} gün` : "boş"}
              </span>
            </button>
          );
        })}
      </div>

      {readOnly ? null : (
      <div className={cn("flex flex-col gap-3 rounded-[6px] border border-[#e6ebf0] bg-[#fafbfc] p-4", ENTER, "slide-in-from-top-2")}>
        <span className="text-[13px] font-semibold text-[#14234b]">Bir neçə günə eyni saat</span>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Günlər">
            {DAY_SHORT_LABELS.map((d) => {
              const on = bulkDays.has(d.key);
              return (
                <button
                  key={d.key}
                  type="button"
                  aria-pressed={on}
                  title={DAY_FULL_LABELS[d.key]}
                  onClick={() => toggleBulkDay(d.key)}
                  className={cn(
                    "h-9 min-w-11 cursor-pointer rounded-[4px] border px-2 text-[13px] font-medium transition-colors",
                    on ? "border-[#00b4cc] bg-[#00b4cc] text-white hover:bg-[#00a3b9]" : "border-[#dfe5eb] bg-white text-[#476c8c] hover:border-[#00b4cc]/60 hover:text-[#14234b]",
                  )}
                >
                  {d.label}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-2">
            {(["startTime", "endTime"] as const).map((field, i) => (
              <span key={field} className="flex items-center gap-2">
                {i === 1 && <span className="text-[#94a3b8]">–</span>}
                <TimeField
                  value={bulkRange[field]}
                  onChange={(value) => setBulkRange((r) => ({ ...r, [field]: value }))}
                  aria-label={field === "startTime" ? "Açılış" : "Bağlanış"}
                  invalid={Boolean(bulkError)}
                />
              </span>
            ))}
          </div>
          <button
            type="button"
            onClick={applyBulk}
            disabled={Boolean(bulkError) || bulkDays.size === 0}
            className="h-9 cursor-pointer rounded-[6px] bg-[#00b4cc] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#00a3b9] disabled:cursor-not-allowed disabled:opacity-50 sm:ml-auto"
          >
            Tətbiq et
          </button>
        </div>
        {bulkError ? <p role="alert" className="text-[12px] font-medium text-[#c62a2f]">{bulkError}</p> : null}
      </div>
      )}

      <ul role="tabpanel" className="divide-y divide-[#eef1f4] overflow-hidden rounded-[6px] border border-[#e6ebf0]">
        {DAYS_ORDER.map((day, dayIndex) => {
          const ranges = rangesOf(day);
          const open = ranges.length > 0;
          const error = dayRangeError(ranges);
          const lastEnd = ranges.at(-1)?.endTime ?? "";
          return (
            <li key={day} className={cn("flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-start", error && "bg-[#e5484d]/[0.03]")}>
              <label className={cn("flex h-9 w-[190px] shrink-0 items-center gap-3", !readOnly && "cursor-pointer")}>
                {/* The switch slot grows from 0 so the day name slides over instead of jumping. */}
                <span
                  aria-hidden={readOnly || undefined}
                  style={stagger(dayIndex)}
                  className={cn(
                    "-mr-3 flex shrink-0 overflow-hidden transition-[width,margin,opacity] duration-300 ease-out motion-reduce:transition-none",
                    readOnly ? "w-0 opacity-0" : "mr-0 w-10 opacity-100",
                  )}
                >
                  <Switch
                    checked={open}
                    disabled={readOnly}
                    tabIndex={readOnly ? -1 : undefined}
                    onCheckedChange={(on) => setDayOpen(day, on)}
                    aria-label={`${DAY_FULL_LABELS[day]} açıqdır`}
                    className={SWITCH_CLASS}
                  />
                </span>
                <span className={cn("text-[14px] font-medium", open ? "text-[#14234b]" : "text-[#94a3b8]")}>{DAY_FULL_LABELS[day]}</span>
              </label>

              {open && readOnly ? (
                <div className={cn("flex min-w-0 flex-1 flex-wrap items-center gap-1.5", ENTER)}>
                  {ranges.map((slot) => (
                    <span key={slot.id} className="inline-flex h-9 items-center rounded-[6px] bg-[#f1f5f9] px-3 text-[14px] tabular-nums text-[#14234b]">
                      {slot.startTime} – {slot.endTime}
                    </span>
                  ))}
                </div>
              ) : open ? (
                <div className={cn("flex min-w-0 flex-1 flex-col gap-2", ENTER)} style={stagger(dayIndex)}>
                  {ranges.map((slot) => (
                    <div key={slot.id} className="flex items-center gap-2">
                      {timeSelect(slot, "startTime", Boolean(error))}
                      <span className="text-[#94a3b8]">–</span>
                      {timeSelect(slot, "endTime", Boolean(error))}
                      <button type="button" onClick={() => removeRange(slot.id)} aria-label="Saatı sil" className={ICON_BUTTON}>
                        <X size={16} />
                      </button>
                    </div>
                  ))}
                  {error ? <p role="alert" className="text-[12px] font-medium text-[#c62a2f]">{error}</p> : null}
                </div>
              ) : (
                <span className="flex h-9 flex-1 items-center text-[13px] text-[#94a3b8]">Bağlı</span>
              )}

              {open && !readOnly ? (
                <div className={cn("flex shrink-0 items-center gap-1 sm:ml-auto", ENTER, "slide-in-from-right-3")} style={stagger(dayIndex)}>
                  <button type="button" onClick={() => addRange(day)} disabled={toMinutes(lastEnd) >= 23 * 60} title="Fasilədən sonra ikinci saat əlavə et" className={cn(ICON_BUTTON, "w-auto gap-1.5 px-2.5 text-[13px] font-medium")}>
                    <Plus size={15} /> Saat
                  </button>
                  <button type="button" onClick={() => copyToAllDays(day)} title="Bu saatları bütün günlərə tətbiq et" aria-label="Bütün günlərə tətbiq et" className={ICON_BUTTON}>
                    <Copy size={15} />
                  </button>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>


      {readOnly ? null : (
      <div className={cn(ENTER, "slide-in-from-bottom-2")} style={{ animationDelay: "200ms" }}>
      <StepFooter
        onReset={onCancel ?? resetAll}
        resetLabel={onCancel ? "Ləğv et" : undefined}
        nextLabel={onSubmit ? "Yadda saxla" : undefined}
        onNext={handleNext}
        busy={isSubmitting}
        idle={Boolean(onSubmit) && unchanged}
      />
      </div>
      )}
    </div>
  );
}
