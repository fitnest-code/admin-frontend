"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Eye, EyeOff, Plus, ShieldCheck, Trash2, UserCheck, UserCog, X } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { cn, normalizePhoneNumber } from "@/lib/utils";
import { useGymStore, LocalAdmin } from "@/lib/store/gym-store";
import { useValidateGymStep7, useCreateGymCompleteV3 } from "@/lib/query/gym-query";
import { useT } from "@/lib/i18n";
import { PhoneInput } from "@/components/ui/phone-input";
import { AdminDataTable, type AdminDataTableColumn } from "@/components/ui/admin-data-table";
import { displayAzPhone } from "@/lib/phone";
import { isEmail, isPersonName } from "@/lib/validators";
import { EmptyBox, FIELD, FIELD_ERROR, Field, PRIMARY_BUTTON, SECONDARY_BUTTON, StepFooter, StepHeader } from "./wizard-ui";

const EMPTY_FORM: LocalAdmin = { firstName: "", lastName: "", phone: "", email: "", password: "", role: "Super admin" };

const ROLES = [
  { value: "Super admin", icon: ShieldCheck, hint: "Zalın əsas idarəçi hesabı" },
  { value: "Admin", icon: UserCheck, hint: "Əlavə idarəçi hesabı" },
] as const;

export function StepAdmins({ onComplete }: { onComplete?: () => void }) {
  const t = useT();
  const router = useRouter();
  const {
    step1Data, step2Trainers, step3Data, step4Data, step5Photos, step6Data,
    step7Admins: admins, addStep7Admin, removeStep7Admin, updateStep7Admin, resetGym,
  } = useGymStore();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [form, setForm] = useState<LocalAdmin>(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [showPwd, setShowPwd] = useState(false);
  const [selected, setSelected] = useState<Set<number>>(new Set());

  const validateStep7 = useValidateGymStep7();
  const createComplete = useCreateGymCompleteV3();

  const openAdd = () => {
    setEditingIndex(null);
    setForm({ ...EMPTY_FORM, role: admins.length === 0 ? "Super admin" : "Admin" });
    setFormErrors({});
    setShowPwd(false);
    setModalOpen(true);
  };
  const openEdit = (index: number) => {
    setEditingIndex(index);
    setForm(admins[index]);
    setFormErrors({});
    setModalOpen(true);
  };
  const closeModal = () => setModalOpen(false);

  useEffect(() => {
    if (!modalOpen) return;
    const escape = (e: KeyboardEvent) => e.key === "Escape" && closeModal();
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [modalOpen]);

  function handleAddAdmin() {
    const errors: Record<string, string> = {};
    const nameError = (value: string, empty: string) =>
      !value.trim() ? empty : !isPersonName(value) ? "Yalnız hərflər, 2–50 simvol" : "";
    errors.firstName = nameError(form.firstName, t.validation.nameRequired);
    errors.lastName = nameError(form.lastName, t.validation.surnameRequired);
    if (form.email.trim() && !isEmail(form.email)) errors.email = t.validation.emailInvalid;

    const normalizedPhone = normalizePhoneNumber(form.phone);
    if (!form.phone.trim()) errors.phone = t.validation.phoneRequired;
    else if (!/^\+994(10|50|51|55|60|70|77|99)\d{7}$/.test(normalizedPhone)) errors.phone = t.validation.phoneInvalid;
    else if (admins.some((a, i) => i !== editingIndex && normalizePhoneNumber(a.phone) === normalizedPhone))
      errors.phone = "Bu nömrə ilə admin artıq əlavə edilib";

    if (editingIndex === null || !form.password) {
      if (!form.password) errors.password = t.validation.passwordRequired;
      else if (form.password.length < 8) errors.password = t.validation.passwordMinLength;
    }

    const found = Object.fromEntries(Object.entries(errors).filter(([, v]) => v));
    if (Object.keys(found).length > 0) {
      setFormErrors(found);
      return;
    }

    const admin = { ...form, phone: normalizedPhone, email: form.email.trim() };
    if (editingIndex !== null) updateStep7Admin(editingIndex, admin);
    else addStep7Admin(admin);
    setModalOpen(false);
    setEditingIndex(null);
  }

  async function handleComplete() {
    if (isCompleting) return;
    if (admins.length === 0) return toast.error(t.admin.atLeastOneAdmin);

    // Step 5 File objects are memory-only (not in localStorage). Refresh / long idle loses them.
    if (!step5Photos || !Array.isArray(step5Photos.rooms)) {
      return toast.error(
        "Şəkil məlumatı itib (səhifə yenilənib ola bilər). Zəhmət olmasa Şəkillər addımına qayıdıb cover və otaq şəkillərini yenidən yükləyin.",
      );
    }
    if (!step1Data || !step3Data || !step4Data || !step6Data) {
      return toast.error(
        "Zal məlumatları natamamdır. Əvvəlki addımları yoxlayıb yenidən davam edin.",
      );
    }

    try {
      const step7Payload = {
        admins: admins.map((a) => ({
          name: a.firstName,
          surname: a.lastName,
          phoneNumber: a.phone,
          email: a.email.trim() === "" ? null : a.email.trim(),
          password: a.password,
          role: a.role || "Admin",
        }) as any),
      };

      // 1. Validate Step 7
      await validateStep7.mutateAsync(step7Payload);

      // 2. Final Sequential Creation
      const gymId = await createComplete.mutateAsync({
        step1: step1Data,
        step2: step2Trainers,
        step3: step3Data,
        step4: step4Data,
        step5: {
          cover: step5Photos.cover ?? null,
          categoryCovers: step5Photos.categoryCovers ?? [],
          rooms: step5Photos.rooms ?? [],
        },
        step6: step6Data,
        step7: step7Payload
      });

      toast.success(`«${step1Data.name}» zalı yaradıldı`);
      resetGym();
      onComplete?.();
      router.push(gymId ? `/gyms/${gymId}` : "/gyms");
    } catch (err: any) {
      const msg = String(err?.response?.data?.message || err?.message || "");
      if (/rooms|null|undefined/i.test(msg) && /read|property/i.test(msg)) {
        toast.error(
          "Şəkil addımı məlumatı tapılmadı. Şəkillər addımına qayıdıb yenidən yükləyin, sonra admin əlavə edin.",
        );
      } else {
        toast.error(msg || t.error.createFailed);
      }
    }
  }

  const isCompleting = validateStep7.isPending || createComplete.isPending;

  const update = (field: keyof LocalAdmin, value: string) => {
    setForm({ ...form, [field]: value });
    if (formErrors[field]) setFormErrors(({ [field]: _gone, ...rest }) => rest);
  };

  const rows = admins.map((admin, index) => ({ ...admin, index }));
  type Row = (typeof rows)[number];
  const allSelected = rows.length > 0 && selected.size === rows.length;
  const roleLabel = (role?: string) => (role === "Super admin" ? t.admin.superAdmin : t.admin.adminRole);

  const columns: AdminDataTableColumn<Row>[] = [
    {
      id: "name",
      label: "Ad / Soyad",
      defaultWidth: 240,
      minWidth: 170,
      maxWidth: 400,
      flex: true,
      render: (a) => (
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-[6px] bg-[#f4f8fa] text-[12px] font-semibold text-[#64748b]">
            {`${a.firstName[0] ?? ""}${a.lastName[0] ?? ""}`.toUpperCase()}
          </span>
          <span className="truncate font-medium text-[#14234b]">{a.firstName} {a.lastName}</span>
        </div>
      ),
    },
    {
      id: "role",
      label: "Rol",
      defaultWidth: 150,
      minWidth: 120,
      maxWidth: 200,
      render: (a) => {
        const superAdmin = a.role === "Super admin";
        const Icon = superAdmin ? ShieldCheck : UserCheck;
        return (
          <span className={cn("inline-flex items-center gap-1.5 rounded-[4px] px-2 py-0.5 text-[12.5px] font-medium", superAdmin ? "bg-[#00b4cc]/10 text-[#00808f]" : "bg-[#f0f3f6] text-[#476c8c]")}>
            <Icon size={14} /> {roleLabel(a.role)}
          </span>
        );
      },
    },
    {
      id: "phone",
      label: "Telefon",
      defaultWidth: 170,
      minWidth: 140,
      maxWidth: 240,
      render: (a) => <span className="whitespace-nowrap tabular-nums">{displayAzPhone(a.phone) || "—"}</span>,
    },
    {
      id: "email",
      label: "E-poçt",
      defaultWidth: 220,
      minWidth: 140,
      maxWidth: 360,
      flex: true,
      render: (a) => (a.email ? <span className="block truncate" title={a.email}>{a.email}</span> : <span className="text-[#94a3b8]">—</span>),
    },
  ];

  const removeSelected = () => {
    [...selected].sort((a, b) => b - a).forEach((index) => removeStep7Admin(index));
    setSelected(new Set());
  };

  return (
    <div className="flex flex-col gap-6 animate-in fade-in duration-300">
      <StepHeader
        title={t.admin.title}
        hint="Zalı idarə edəcək hesabları əlavə edin. Ən azı bir admin lazımdır; ilk admin adətən Super admin olur."
        action={
          <button type="button" onClick={openAdd} className={PRIMARY_BUTTON}>
            {t.admin.addAdmin}
            <Plus size={16} />
          </button>
        }
      />

      {admins.length === 0 ? (
        <EmptyBox icon={<UserCog size={28} />} text={t.admin.noAdmins} />
      ) : (
        <AdminDataTable
          storageKey="gym-wizard-admins"
          columns={columns}
          rows={rows}
          getRowId={(a) => a.index}
          onRowClick={(a) => openEdit(a.index)}
          selection={{
            headerChecked: allSelected,
            headerIndeterminate: selected.size > 0 && !allSelected,
            onToggleAll: () => setSelected(allSelected ? new Set() : new Set(rows.map((a) => a.index))),
            isRowSelected: (id) => selected.has(Number(id)),
            onToggleRow: (id) =>
              setSelected((prev) => {
                const next = new Set(prev);
                if (!next.delete(Number(id))) next.add(Number(id));
                return next;
              }),
          }}
          selectedCount={selected.size}
          selectedLabel={`${selected.size} admin seçildi`}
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
          useGymStore.getState().resetStep7Admins();
          setSelected(new Set());
        }}
        onNext={handleComplete}
        busy={isCompleting}
        nextLabel={t.gyms.createGym}
        resetLabel={t.common.reset}
      />

      {modalOpen &&
        createPortal(
          <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-[#0b1a2b]/45 p-4 font-sans backdrop-blur-[2px]" onClick={(e) => e.target === e.currentTarget && closeModal()}>
            <form
              role="dialog"
              aria-modal="true"
              aria-labelledby="admin-form-title"
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                handleAddAdmin();
              }}
              className="flex max-h-[calc(100dvh-2rem)] w-full max-w-[620px] flex-col overflow-hidden rounded-[6px] border border-[#e6ebf0] bg-white shadow-[0_24px_60px_-20px_rgba(2,22,42,0.35)] animate-in fade-in zoom-in-95 duration-200"
            >
              <div className="flex items-center justify-between gap-3 border-b border-[#eef1f4] px-6 py-4">
                <h2 id="admin-form-title" className="text-[16px] font-semibold text-[#14234b]">{editingIndex !== null ? t.admin.editAdmin : t.admin.addAdmin}</h2>
                <button type="button" onClick={closeModal} aria-label="Bağla" className="flex size-8 cursor-pointer items-center justify-center rounded-[4px] text-[#476c8c] transition-colors hover:bg-[#f0f3f6] hover:text-[#14234b]">
                  <X size={18} />
                </button>
              </div>

              <div className="grid grid-cols-1 gap-4 overflow-y-auto px-6 py-5 sm:grid-cols-2">
                <Field label={t.common.name} required error={formErrors.firstName}>
                  <input autoFocus value={form.firstName} maxLength={50} autoComplete="off" onChange={(e) => update("firstName", e.target.value)} placeholder={t.placeholder.adminName} className={cn(FIELD, formErrors.firstName && FIELD_ERROR)} />
                </Field>
                <Field label={t.common.surname} required error={formErrors.lastName}>
                  <input value={form.lastName} maxLength={50} autoComplete="off" onChange={(e) => update("lastName", e.target.value)} placeholder={t.placeholder.adminSurname} className={cn(FIELD, formErrors.lastName && FIELD_ERROR)} />
                </Field>
                <Field label={t.common.phone} required error={formErrors.phone} hint="Admin bu nömrə ilə daxil olacaq">
                  <PhoneInput value={form.phone} onChange={(value) => update("phone", value)} invalid={Boolean(formErrors.phone)} />
                </Field>
                <Field label={t.common.email} error={formErrors.email}>
                  <input inputMode="email" autoComplete="off" value={form.email} onChange={(e) => update("email", e.target.value)} placeholder={t.placeholder.email} className={cn(FIELD, formErrors.email && FIELD_ERROR)} />
                </Field>

                <div className="flex flex-col gap-1.5 sm:col-span-2">
                  <span className="text-[13px] leading-5 font-medium text-[#476c8c]">{t.common.role}</span>
                  <div role="radiogroup" aria-label={t.common.role} className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {ROLES.map(({ value, icon: Icon, hint }) => {
                      const on = (form.role || "Admin") === value;
                      return (
                        <button
                          key={value}
                          type="button"
                          role="radio"
                          aria-checked={on}
                          onClick={() => update("role", value)}
                          className={cn(
                            "flex cursor-pointer items-start gap-3 rounded-[6px] border p-3 text-left transition-colors",
                            on ? "border-[#00b4cc] bg-[#00b4cc]/[0.06]" : "border-[#dfe5eb] hover:border-[#c9d3dc]",
                          )}
                        >
                          <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-[4px]", on ? "bg-[#00b4cc] text-white" : "bg-[#f0f3f6] text-[#476c8c]")}>
                            <Icon size={16} />
                          </span>
                          <span className="flex flex-col gap-0.5">
                            <span className="text-[13.5px] font-semibold text-[#14234b]">{roleLabel(value)}</span>
                            <span className="text-[12px] leading-4 text-[#64748b]">{hint}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {(editingIndex === null || !form.password) && (
                  <Field label={t.common.password} required error={formErrors.password} hint="Ən azı 8 simvol" className="sm:col-span-2">
                    <div className="relative">
                      <input type={showPwd ? "text" : "password"} autoComplete="new-password" value={form.password} onChange={(e) => update("password", e.target.value)} placeholder={t.placeholder.password} className={cn(FIELD, "pr-11", formErrors.password && FIELD_ERROR)} />
                      <button type="button" onClick={() => setShowPwd(!showPwd)} aria-label={showPwd ? "Şifrəni gizlət" : "Şifrəni göstər"} className="absolute top-1/2 right-2 flex size-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-[4px] text-[#64748b] transition-colors hover:bg-[#f0f3f6] hover:text-[#14234b]">
                        {showPwd ? <EyeOff size={17} /> : <Eye size={17} />}
                      </button>
                    </div>
                  </Field>
                )}
              </div>

              <div className="flex justify-end gap-3 border-t border-[#eef1f4] bg-[#fafbfc] px-6 py-4">
                <button type="button" onClick={closeModal} className={cn(SECONDARY_BUTTON, "min-w-[140px]")}>{t.common.cancel}</button>
                <button type="submit" className={cn(PRIMARY_BUTTON, "min-w-[140px]")}>{t.common.save}</button>
              </div>
            </form>
          </div>,
          document.body,
        )}
    </div>
  );
}
