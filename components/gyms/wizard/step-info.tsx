"use client";

import { useState, useEffect, useRef } from "react";
import { Loader2, Plus, Trash2, ChevronDown, Check } from "lucide-react";
import { cn, normalizePhoneNumber } from "@/lib/utils";
import { useGymStore } from "@/lib/store/gym-store";
import { useCategories, useValidateGymStep1V3 } from "@/lib/query/gym-query";
import { ContentLocale, GymStep1PayloadV3 } from "@/lib/types/gym";
import {
  EMPTY_LOCALIZED_TEXT,
  buildStep1PayloadV3,
  toLocalizedTextMap,
  type LocalizedTextMap,
} from "@/lib/gyms/multilingual";
import { toast } from "sonner";
import { EmptyBox, FIELD, FIELD_ERROR, Field, PRIMARY_BUTTON, Section, StepFooter, StepHeader, TEXTAREA } from "./wizard-ui";
import { PhoneInput } from "@/components/ui/phone-input";

const AZ_PHONE_REGEX = /^(\+994|0)?\s?(10|50|51|55|60|70|77|99)(\s?\d){7}$/;

interface SubcategoryBlock {
  id: string;
  categoryId: number | null;
  phone: string;
  about: LocalizedTextMap;
}

export function StepInfo({ onNext }: { onNext: () => void }) {
  const { step1Data, setStep1Data } = useGymStore();

  const [name, setName] = useState(step1Data?.name || "");
  const [about, setAbout] = useState<LocalizedTextMap>(() =>
    toLocalizedTextMap({
      AZ: step1Data?.description,
      EN: step1Data?.descriptionEn,
      RU: step1Data?.descriptionRu,
    }),
  );
  const [phone, setPhone] = useState(step1Data?.phone || "");
  const [email, setEmail] = useState(step1Data?.email || "");

  const [mainCategoryId, setMainCategoryId] = useState<number | null>(
    step1Data?.mainCategoryDetails?.[0]?.categoryId || null
  );

  const [hasSubcategories, setHasSubcategories] = useState<boolean>(
    step1Data?.hasSubcategories ?? !!(step1Data?.subCategoryDetails && step1Data.subCategoryDetails.length > 0)
  );

  const [subCategoryBlocks, setSubCategoryBlocks] = useState<SubcategoryBlock[]>(() => {
    if (step1Data?.subCategoryDetails && step1Data.subCategoryDetails.length > 0) {
      return step1Data.subCategoryDetails.map((detail, idx) => ({
        id: `block-${idx}-${Date.now()}`,
        categoryId: detail.categoryId,
        phone: detail.phone || "",
        about: toLocalizedTextMap({
          AZ: detail.description,
          EN: detail.descriptionEn,
          RU: detail.descriptionRu,
        }),
      }));
    }
    return [];
  });

  const [selectedLessonTypeIds, setSelectedLessonTypeIds] = useState<Set<number>>(
    new Set(step1Data?.lessonTypeIds || [])
  );

  const [errors, setErrors] = useState<{
    mainCategoryId?: string;
    name?: string;
    phone?: string;
    email?: string;
    subcategories?: Record<string, string>;
  }>({});

  const [isMainDropdownOpen, setIsMainDropdownOpen] = useState(false);
  const [openSubDropdownId, setOpenSubDropdownId] = useState<string | null>(null);

  const mainDropdownRef = useRef<HTMLDivElement>(null);
  const subDropdownRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (mainDropdownRef.current && !mainDropdownRef.current.contains(event.target as Node)) {
        setIsMainDropdownOpen(false);
      }
      if (openSubDropdownId) {
        const ref = subDropdownRefs.current[openSubDropdownId];
        if (ref && !ref.contains(event.target as Node)) {
          setOpenSubDropdownId(null);
        }
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [openSubDropdownId]);

  const { data: categoriesData, isLoading: categoriesLoading } = useCategories();
  const validateStep1 = useValidateGymStep1V3();

  // Filter main categories so that if selected as subcategory, they are locked out
  const selectedSubIds = subCategoryBlocks
    .map((b) => b.categoryId)
    .filter((id): id is number => id !== null);

  const mainCategoryOptions =
    categoriesData?.items?.filter((c) => !selectedSubIds.includes(c.id)) || [];

  // Get available subcategories for a block
  const getSubcategoryOptions = (currentBlockId: string) => {
    const selectedOtherSubIds = subCategoryBlocks
      .filter((b) => b.id !== currentBlockId && b.categoryId !== null)
      .map((b) => b.categoryId as number);

    return (
      categoriesData?.items?.filter(
        (c) => c.id !== mainCategoryId && !selectedOtherSubIds.includes(c.id)
      ) || []
    );
  };

  // Sync selected lesson types when categories change
  useEffect(() => {
    if (!categoriesData?.items) return;
    const activeCategoryIds = [
      ...(mainCategoryId ? [mainCategoryId] : []),
      ...subCategoryBlocks.map((b) => b.categoryId).filter((id): id is number => id !== null),
    ];
    const activeCategories = categoriesData.items.filter((c) =>
      activeCategoryIds.includes(c.id)
    );
    const activeLessonTypeIds = new Set(
      activeCategories.flatMap((c) => c.lessonTypes || []).map((lt) => lt.id)
    );

    setSelectedLessonTypeIds((prev) => {
      const next = new Set(prev);
      let changed = false;
      for (const id of prev) {
        if (!activeLessonTypeIds.has(id)) {
          next.delete(id);
          changed = true;
        }
      }
      // auto-select new active lesson types if set was empty or to help user
      if (prev.size === 0 && activeLessonTypeIds.size > 0) {
        activeLessonTypeIds.forEach((id) => next.add(id));
        changed = true;
      }
      return changed ? next : prev;
    });
  }, [mainCategoryId, subCategoryBlocks, categoriesData]);

  // Aggregate union of lesson types for display
  const selectedCategories =
    categoriesData?.items?.filter(
      (c) =>
        mainCategoryId === c.id || subCategoryBlocks.some((b) => b.categoryId === c.id)
    ) || [];

  const allLessonTypes = selectedCategories.reduce((acc, cat) => {
    if (cat.lessonTypes) {
      cat.lessonTypes.forEach((lt) => {
        if (!acc.some((item) => item.id === lt.id)) {
          acc.push(lt);
        }
      });
    }
    return acc;
  }, [] as { id: number; name: string }[]);

  const selectMainCategory = (id: number) => {
    setMainCategoryId(id);
    setIsMainDropdownOpen(false);
    if (errors.mainCategoryId) setErrors((p) => ({ ...p, mainCategoryId: undefined }));
  };

  const handleToggleSubcategories = (checked: boolean) => {
    setHasSubcategories(checked);
    if (checked) {
      if (subCategoryBlocks.length === 0) {
        setSubCategoryBlocks([
          { id: `block-${Date.now()}`, categoryId: null, phone: "", about: { ...EMPTY_LOCALIZED_TEXT } },
        ]);
      }
    } else {
      setSubCategoryBlocks([]);
    }
  };

  const addSubcategoryBlock = () => {
    setSubCategoryBlocks((prev) => [
      ...prev,
      { id: `block-${Date.now()}`, categoryId: null, phone: "", about: { ...EMPTY_LOCALIZED_TEXT } },
    ]);
  };

  const removeSubcategoryBlock = (id: string) => {
    setSubCategoryBlocks((prev) => prev.filter((b) => b.id !== id));
    // Clear subcategory specific error
    if (errors.subcategories) {
      const newSubs = { ...errors.subcategories };
      delete newSubs[id];
      delete newSubs[`${id}_phone`];
      setErrors((prev) => ({ ...prev, subcategories: newSubs }));
    }
  };

  const updateSubcategoryBlock = (id: string, fields: Partial<SubcategoryBlock>) => {
    setSubCategoryBlocks((prev) =>
      prev.map((b) => (b.id === id ? { ...b, ...fields } : b))
    );
    // Clear subcategory specific error on change
    if (errors.subcategories) {
      const newSubs = { ...errors.subcategories };
      if (fields.categoryId !== undefined) delete newSubs[id];
      if (fields.phone !== undefined) delete newSubs[`${id}_phone`];
      setErrors((prev) => ({ ...prev, subcategories: newSubs }));
    }
  };

  const toggleLessonType = (id: number) => {
    setSelectedLessonTypeIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const updateAbout = (locale: ContentLocale, value: string) => {
    setAbout((prev) => ({ ...prev, [locale]: value }));
  };

  const buildPayload = (): GymStep1PayloadV3 =>
    buildStep1PayloadV3(
      {
        name,
        phone,
        email,
        hasSubcategories,
        lessonTypeIds: Array.from(selectedLessonTypeIds),
        mainCategoryId,
        about,
        subCategories: subCategoryBlocks.map((block) => ({
          categoryId: block.categoryId,
          phone: block.phone,
          about: block.about,
        })),
      },
      normalizePhoneNumber,
    );

  const validateLocal = () => {
    const newErrors: typeof errors = {};

    if (!mainCategoryId) {
      newErrors.mainCategoryId = "Kateqoriya seçilməlidir";
    }

    if (!name.trim()) {
      newErrors.name = "Zal adı daxil edilməlidir";
    } else if (name.trim().length < 2) {
      newErrors.name = "Zal adı ən azı 2 simvoldan ibarət olmalıdır";
    }

    if (!phone.trim()) {
      newErrors.phone = "Telefon nömrəsi daxil edilməlidir";
    } else {
      const cleaned = phone.replace(/[\s()\-]/g, "");
      if (!AZ_PHONE_REGEX.test(cleaned)) {
        newErrors.phone = "Yanlış mobil nömrə formatı (Məs: 0501234567)";
      }
    }

    if (email && email.trim()) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email.trim())) {
        newErrors.email = "Yanlış e-poçt formatı";
      }
    }

    if (hasSubcategories) {
      const subcategoryErrors: Record<string, string> = {};
      let hasSubError = false;

      if (subCategoryBlocks.length === 0) {
        toast.error("Ən azı bir alt kateqoriya əlavə edilməlidir");
        hasSubError = true;
      } else {
        const selectedIds = new Set<number>();
        subCategoryBlocks.forEach((block) => {
          if (!block.categoryId) {
            subcategoryErrors[block.id] = "Alt kateqoriya seçilməlidir";
            hasSubError = true;
          } else if (selectedIds.has(block.categoryId)) {
            subcategoryErrors[block.id] = "Bu alt kateqoriya artıq seçilib";
            hasSubError = true;
          } else if (block.categoryId === mainCategoryId) {
            subcategoryErrors[block.id] = "Alt kateqoriya əsas kateqoriya ilə eyni ola bilməz";
            hasSubError = true;
          } else {
            selectedIds.add(block.categoryId);
          }

          if (block.phone.trim()) {
            const cleanedSubPhone = block.phone.replace(/[\s()\-]/g, "");
            if (!AZ_PHONE_REGEX.test(cleanedSubPhone)) {
              subcategoryErrors[`${block.id}_phone`] = "Yanlış mobil nömrə formatı";
              hasSubError = true;
            }
          }
        });
      }

      if (hasSubError) {
        newErrors.subcategories = subcategoryErrors;
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleNext = async () => {
    if (!validateLocal()) {
      toast.error("Zəhmət olmasa formdakı səhvləri düzəldin");
      return;
    }

    try {
      const payload = buildPayload();
      await validateStep1.mutateAsync(payload);
      setStep1Data(payload);
      onNext();
    } catch (err: any) {
      const errMsg = err?.response?.data?.message || err?.message || "Məlumatlar yanlışdır";
      toast.error(errMsg);
    }
  };

  const isSaving = validateStep1.isPending;

  const resetAll = () => {
    const { resetStep1Data } = useGymStore.getState();
    resetStep1Data();
    setName("");
    setAbout({ ...EMPTY_LOCALIZED_TEXT });
    setPhone("");
    setEmail("");
    setMainCategoryId(null);
    setHasSubcategories(false);
    setSubCategoryBlocks([]);
    setSelectedLessonTypeIds(new Set());
    setErrors({});
  };

  const DROPDOWN_PANEL =
    "absolute left-0 right-0 top-full z-50 mt-1 max-h-[240px] overflow-y-auto rounded-[6px] border border-[rgb(1_23_41/0.08)] bg-white p-1.5 shadow-[0_16px_36px_-16px_rgba(2,22,42,0.3)] animate-in fade-in duration-150";
  const DROPDOWN_ITEM =
    "flex w-full cursor-pointer items-center justify-between rounded-[4px] px-2.5 py-2 text-left text-[13px] font-medium text-[#14234b] transition-colors hover:bg-[#00b4cc]/10";

  return (
    <div className="flex flex-col gap-7 animate-in fade-in duration-500">
      <StepHeader title="Zal məlumatları" hint="Zalın adı, kateqoriyası və əlaqə məlumatları" />

      <Section title="Əsas məlumat">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Zal adı" required error={errors.name}>
            <input
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (errors.name) setErrors((p) => ({ ...p, name: undefined }));
              }}
              placeholder="Zal adı"
              className={cn(FIELD, errors.name && FIELD_ERROR)}
            />
          </Field>

          {/* Main Category Dropdown */}
          <div ref={mainDropdownRef}>
            <Field label="Kateqoriya" required error={errors.mainCategoryId}>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setIsMainDropdownOpen(!isMainDropdownOpen)}
                  className={cn(FIELD, "flex cursor-pointer items-center justify-between", errors.mainCategoryId && FIELD_ERROR)}
                >
                  {mainCategoryId ? (
                    <span>{categoriesData?.items?.find((c) => c.id === mainCategoryId)?.name || "Fitness"}</span>
                  ) : (
                    <span className="font-normal text-[#94a3b8]">Kateqoriya seçin</span>
                  )}
                  <ChevronDown
                    size={16}
                    className={cn("text-[#64748b] transition-transform", isMainDropdownOpen && "rotate-180")}
                  />
                </button>

                {isMainDropdownOpen && (
                  <div className={DROPDOWN_PANEL}>
                    {categoriesLoading ? (
                      <div className="flex items-center justify-center gap-2 p-4 text-[13px] text-[#64748b]">
                        <Loader2 className="h-4 w-4 animate-spin text-[#00b4cc]" />
                        Yüklənir...
                      </div>
                    ) : mainCategoryOptions.length > 0 ? (
                      mainCategoryOptions.map((cat) => {
                        const isSelected = mainCategoryId === cat.id;
                        return (
                          <button
                            type="button"
                            key={cat.id}
                            onClick={() => selectMainCategory(cat.id)}
                            className={cn(DROPDOWN_ITEM, isSelected && "bg-[#00b4cc]/10 text-[#006b79]")}
                          >
                            {cat.name}
                            {isSelected && <Check size={15} />}
                          </button>
                        );
                      })
                    ) : (
                      <div className="p-4 text-center text-[13px] text-[#94a3b8]">Kateqoriya tapılmadı</div>
                    )}
                  </div>
                )}
              </div>
            </Field>
          </div>
        </div>

        {/* About — free text only; EN/RU fall back to AZ when blank */}
        <Field label="Haqqında">
          <textarea value={about.AZ ?? ""} onChange={(e) => updateAbout("AZ", e.target.value)} placeholder="Zal haqqında qısa məlumat" className={TEXTAREA} />
        </Field>
      </Section>

      {/* Subcategories switch and dynamic blocks */}
      <Section
        title="Alt kateqoriyalar"
        action={
          hasSubcategories ? (
            <button type="button" onClick={addSubcategoryBlock} className={PRIMARY_BUTTON}>
              <Plus size={16} />
              Əlavə et
            </button>
          ) : undefined
        }
      >
        <button
          type="button"
          role="checkbox"
          aria-checked={hasSubcategories}
          onClick={() => handleToggleSubcategories(!hasSubcategories)}
          className="group flex cursor-pointer items-center gap-3 self-start text-left select-none"
        >
          <span
            className={cn(
              "flex size-5 items-center justify-center rounded-[4px] border transition-colors",
              hasSubcategories ? "border-[#00b4cc] bg-[#00b4cc] text-white" : "border-[#c9d3dc] bg-white group-hover:border-[#00b4cc]",
            )}
          >
            {hasSubcategories && <Check size={13} strokeWidth={3} />}
          </span>
          <span className="text-[14px] font-medium text-[#14234b]">Bu zalda alt kateqoriyalar mövcuddur.</span>
        </button>

        {hasSubcategories && (
          <div className="flex flex-col gap-4 animate-in slide-in-from-top-2 duration-200">
            {subCategoryBlocks.length === 0 && <EmptyBox text="Alt kateqoriya əlavə edilməyib" />}
            {subCategoryBlocks.map((block, idx) => {
              const availableOptions = getSubcategoryOptions(block.id);
              const blockError = errors.subcategories?.[block.id];
              const blockPhoneError = errors.subcategories?.[`${block.id}_phone`];

              return (
                <div
                  key={block.id}
                  className="flex flex-col gap-4 rounded-[6px] border border-[#e3e9ee] bg-[#fafbfc] p-4 animate-in fade-in duration-200"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] font-semibold tracking-wide text-[#476c8c] uppercase">
                      Alt Kateqoriya #{idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeSubcategoryBlock(block.id)}
                      className="flex size-8 cursor-pointer items-center justify-center rounded-[4px] text-[#64748b] transition-colors hover:bg-[#e5484d]/10 hover:text-[#c62a2f]"
                      title="Alt kateqoriyanı sil"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div
                      ref={(el) => {
                        subDropdownRefs.current[block.id] = el;
                      }}
                    >
                      <Field label="Alt kateqoriya" error={blockError}>
                        <div className="relative">
                          <button
                            type="button"
                            onClick={() => setOpenSubDropdownId(openSubDropdownId === block.id ? null : block.id)}
                            className={cn(FIELD, "flex cursor-pointer items-center justify-between", blockError && FIELD_ERROR)}
                          >
                            {block.categoryId ? (
                              <span>{categoriesData?.items?.find((c) => c.id === block.categoryId)?.name}</span>
                            ) : (
                              <span className="font-normal text-[#94a3b8]">Alt kateqoriya seçin</span>
                            )}
                            <ChevronDown size={16} className="text-[#64748b]" />
                          </button>

                          {openSubDropdownId === block.id && (
                            <div className={DROPDOWN_PANEL}>
                              {availableOptions.length > 0 ? (
                                availableOptions.map((cat) => (
                                  <button
                                    type="button"
                                    key={cat.id}
                                    onClick={() => {
                                      updateSubcategoryBlock(block.id, { categoryId: cat.id });
                                      setOpenSubDropdownId(null);
                                    }}
                                    className={DROPDOWN_ITEM}
                                  >
                                    {cat.name}
                                  </button>
                                ))
                              ) : (
                                <div className="p-3 text-center text-[12px] text-[#94a3b8]">
                                  Əlavə edilə bilən kateqoriya yoxdur
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </Field>
                    </div>

                    <Field label="Telefon nömrəsi" error={blockPhoneError}>
                      <PhoneInput
                        value={block.phone}
                        onChange={(value) => updateSubcategoryBlock(block.id, { phone: value })}
                        invalid={Boolean(blockPhoneError)}
                      />
                    </Field>
                  </div>

                  <Field label="Haqqında">
                    <textarea
                      value={block.about.AZ ?? ""}
                      onChange={(e) => updateSubcategoryBlock(block.id, { about: { ...block.about, AZ: e.target.value } })}
                      placeholder="Alt kateqoriya haqqında qısa məlumat"
                      className={TEXTAREA}
                    />
                  </Field>
                </div>
              );
            })}
          </div>
        )}
      </Section>

      <Section title="Əlaqə">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Telefon nömrəsi" required error={errors.phone}>
            <PhoneInput
              value={phone}
              onChange={(value) => {
                setPhone(value);
                if (errors.phone) setErrors((p) => ({ ...p, phone: undefined }));
              }}
              invalid={Boolean(errors.phone)}
            />
          </Field>

          <Field label="E-Poçt" error={errors.email}>
            <input
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (errors.email) setErrors((p) => ({ ...p, email: undefined }));
              }}
              placeholder="asss@gmail.com"
              className={cn(FIELD, errors.email && FIELD_ERROR)}
            />
          </Field>
        </div>
      </Section>

      <StepFooter onReset={resetAll} onNext={handleNext} busy={isSaving} />
    </div>
  );
}
