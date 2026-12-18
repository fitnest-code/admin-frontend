"use client";

import { useState, useCallback, useEffect } from "react";
import Image from "next/image";
import { X, Plus, Loader2, Pencil, Check, Trash2 } from "lucide-react";
import { useLessonTypes } from "@/lib/query/use-lesson-types";
import { apiGet, apiPost, apiRequest } from "@/lib/api/client";
import { useQueryClient } from "@tanstack/react-query";
import { useT } from "@/lib/i18n";
import { emptyLanguageRecord, useLanguages } from "@/lib/query/use-languages";
import { Field, FIELD, FIELD_ERROR, PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/components/gyms/wizard/wizard-ui";
import { cn } from "@/lib/utils";
import { ImageField } from "../image-field";

/** GET /admin/v1/categories/{id}: names by language code (AZ is the base name). */
interface CategoryDetail {
  names: Record<string, string>;
  lessonTypes: { id: number; names: Record<string, string> }[];
}

type LessonTypeItem = { id: number; name: string; names?: Record<string, string> };

export interface CategoryFormData {
  name: string;
  photo: File | null;
  icon: File | null;
  lessonTypeIds?: number[];
  translations?: { languageCode: string; fieldValue: string }[];
}

interface CategoryModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (data: CategoryFormData) => void;
  initialData?: { id?: number; name: string; image: string; iconUrl?: string; lessonTypes?: { id: number; name: string }[] };
  mode?: "create" | "edit";
}

function RowButton({ label, onClick, disabled, tone, children }: { label: string; onClick: () => void; disabled?: boolean; tone?: "ok" | "danger"; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-[4px] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#00b4cc]/40 disabled:pointer-events-none disabled:opacity-30",
        tone === "danger" ? "text-[#dc2626] hover:bg-[#dc2626]/10" : tone === "ok" ? "text-[#15803d] hover:bg-[#15803d]/10" : "text-[#476c8c] hover:bg-[#eef3f6]",
      )}
    >
      {children}
    </button>
  );
}

/** Not a label: the cropper opens inside it, and a click there must not reach the file picker. */
function PictureBox({ label, hint, children }: { label: string; hint: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[13px] leading-5 font-medium text-[#476c8c]">{label}</span>
      {children}
      <span className="text-[12px] text-[#94a3b8]">{hint}</span>
    </div>
  );
}

export default function CategoryModal({
  open,
  onOpenChange,
  onSave,
  initialData,
  mode = "create",
}: CategoryModalProps) {
  const t = useT();
  const { languages } = useLanguages();
  const primaryLang = languages.includes("AZ") ? "AZ" : languages[0] ?? "AZ";
  const [activeTab, setActiveTab] = useState<string>(primaryLang);
  const [names, setNames] = useState<Record<string, string>>({});

  const queryClient = useQueryClient();
  const [editingLtId, setEditingLtId] = useState<number | null>(null);
  const [editingLtValue, setEditingLtValue] = useState<string>("");

  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [iconPreview, setIconPreview] = useState<string | null>(null);
  const [selectedIconFile, setSelectedIconFile] = useState<File | null>(null);
  const [selectedLessonTypeIds, setSelectedLessonTypeIds] = useState<Set<number>>(new Set());
  const [categoryLessonTypes, setCategoryLessonTypes] = useState<LessonTypeItem[]>([]);
  const [triedSave, setTriedSave] = useState(false);

  const { createLessonType, deleteLessonType } = useLessonTypes(activeTab);

  useEffect(() => {
    queryClient.invalidateQueries({ queryKey: ["lesson-types"] });
  }, [activeTab, queryClient]);

  useEffect(() => {
    if (!open) return;

    const primaryName = initialData?.name ?? "";
    const initialNames = emptyLanguageRecord(languages, { [primaryLang]: primaryName });
    setNames(initialNames);
    setActiveTab(primaryLang);
    setImagePreview(initialData?.image ?? null);
    setIconPreview(initialData?.iconUrl ?? null);
    setSelectedFile(null);
    setSelectedIconFile(null);
    setTriedSave(false);
    if (initialData?.lessonTypes) {
      setCategoryLessonTypes(initialData.lessonTypes);
      setSelectedLessonTypeIds(new Set(initialData.lessonTypes.map((lt) => lt.id)));
    } else {
      setCategoryLessonTypes([]);
      setSelectedLessonTypeIds(new Set());
    }

    if (mode === "edit" && initialData?.id) {
      let stale = false;
      // One request: the names in every language and the lesson types with theirs.
      apiGet<CategoryDetail>(`/api/admin/v1/categories/${initialData.id}`)
        .then((detail) => {
          if (stale) return;
          setNames(emptyLanguageRecord(languages, Object.fromEntries(
            Object.entries(detail.names).filter(([lang]) => languages.includes(lang.toUpperCase())),
          )));
          setCategoryLessonTypes(detail.lessonTypes.map((lt) => ({ id: lt.id, name: lt.names[primaryLang] ?? "", names: lt.names })));
          setSelectedLessonTypeIds(new Set(detail.lessonTypes.map((lt) => lt.id)));
        })
        .catch((err) => console.error("Error fetching category:", err));
      return () => {
        stale = true;
      };
    }
    // initialData is rebuilt by the parent on every render and `languages` can be a fresh fallback array;
    // depend on stable values so a re-render (e.g. a failed save) does not wipe typed input.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialData?.id, mode, languages.join(","), primaryLang]);

  const handleFile = useCallback((file: File) => {
    setSelectedFile(file);
    const reader = new FileReader();
    reader.onload = (e) => setImagePreview(e.target?.result as string);
    reader.readAsDataURL(file);
  }, []);

  const handleIconFile = useCallback((file: File) => {
    setSelectedIconFile(file);
    const reader = new FileReader();
    reader.onload = (e) => setIconPreview(e.target?.result as string);
    reader.readAsDataURL(file);
  }, []);

  const [newLessonTypeName, setNewLessonTypeName] = useState("");
  const [isSubmittingLessonType, setIsSubmittingLessonType] = useState(false);

  const handleSave = () => {
    const primaryName = (names[primaryLang] || "").trim();
    setTriedSave(true);
    if (!primaryName) {
      setActiveTab(primaryLang);
      return;
    }
    onSave({
      name: primaryName,
      photo: selectedFile,
      icon: selectedIconFile,
      lessonTypeIds: Array.from(selectedLessonTypeIds),
      translations: Object.entries(names)
        .filter(([lang, val]) => mode === "edit" && lang !== primaryLang && val.trim() !== "")
        .map(([lang, val]) => ({
          languageCode: lang,
          fieldValue: val.trim(),
        })),
    });
  };

  const handleAddLessonTypeSubmit = async () => {
    const trimmed = newLessonTypeName.trim();
    if (!trimmed || isSubmittingLessonType) return;

    setIsSubmittingLessonType(true);
    try {
      const result = await createLessonType(trimmed);
      setCategoryLessonTypes((prev) => {
        if (prev.some((item) => item.id === result.id)) return prev;
        return [...prev, { id: result.id, name: result.name }];
      });
      setSelectedLessonTypeIds((prev) => new Set(prev).add(result.id));
      setNewLessonTypeName("");
    } catch (err) {
      console.error("Error creating lesson type", err);
    } finally {
      setIsSubmittingLessonType(false);
    }
  };

  const toggleLessonType = (id: number) => {
    setSelectedLessonTypeIds((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(id)) newSet.delete(id);
      else newSet.add(id);
      return newSet;
    });
  };

  const handleDeleteLessonType = async (id: number) => {
    try {
      await deleteLessonType(id);
    } catch (err) {
      console.warn("Global delete note:", err);
    } finally {
      setCategoryLessonTypes((prev) => prev.filter((lt) => lt.id !== id));
      setSelectedLessonTypeIds((prev) => {
        const newSet = new Set(prev);
        newSet.delete(id);
        return newSet;
      });
    }
  };

  const lessonTypeName = (lt: LessonTypeItem) => lt.names?.[activeTab] ?? (activeTab === primaryLang ? lt.name : "");

  const handleStartEditLessonType = (lt: LessonTypeItem) => {
    setEditingLtId(lt.id);
    setEditingLtValue(lessonTypeName(lt));
  };

  const handleConfirmEditLessonType = async (lt: any) => {
    const trimmed = editingLtValue.trim();
    if (!trimmed || isSubmittingLessonType) return;
    setIsSubmittingLessonType(true);

    try {
      if (activeTab === primaryLang) {
        await apiRequest(`/admin/lesson-types/${lt.id}`, {
          method: "PUT",
          body: { name: trimmed },
        });
      } else {
        await apiRequest(`/admin/translations`, {
          method: "PUT",
          body: {
            entityType: "LessonType",
            entityId: String(lt.id),
            fieldName: "name",
            languageCode: activeTab,
            fieldValue: trimmed
          }
        });
      }
      setCategoryLessonTypes((prev) =>
        prev.map((item) =>
          item.id === lt.id
            ? { ...item, name: activeTab === primaryLang ? trimmed : item.name, names: { ...item.names, [activeTab]: trimmed } }
            : item,
        ),
      );
      setEditingLtId(null);
      setEditingLtValue("");
      queryClient.invalidateQueries({ queryKey: ["lesson-types"] });
    } catch (err) {
      console.error("Failed to update lesson type name/translation:", err);
    } finally {
      setIsSubmittingLessonType(false);
    }
  };

  const handleCancelEditLessonType = () => {
    setEditingLtId(null);
    setEditingLtValue("");
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center font-sans p-4 sm:py-10">
      <div className="fixed inset-0 bg-black/40 backdrop-blur-sm" onClick={() => onOpenChange(false)} />
      
      <div className="relative z-10 w-full max-w-[520px] max-h-[90vh] overflow-hidden rounded-[6px] bg-white border border-[#ececed] flex flex-col p-4 sm:p-6 gap-4 shadow-2xl">
        
        {/* Header */}
        <div className="w-full flex items-center justify-between gap-5 text-[#101828] border-b border-[#ececed] pb-2.5">
          <h2 className="text-[16px] sm:text-[18px] font-semibold leading-tight">
            {mode === "create" ? t.categories.createHeader : t.categories.editHeader}
          </h2>
          {mode === "edit" && (
          <div role="tablist" className="ml-auto mr-3 flex rounded-[4px] bg-[#eef3f6] p-0.5">
            {languages.map((lang) => (
              <button
                key={lang}
                type="button"
                role="tab"
                aria-selected={activeTab === lang}
                onClick={() => setActiveTab(lang)}
                className={cn(
                  "h-8 min-w-11 cursor-pointer rounded-[4px] px-3 text-xs font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#00b4cc]/40",
                  activeTab === lang ? "bg-white text-[#14234b] shadow-sm" : "text-[#476c8c] hover:text-[#14234b]",
                )}
              >
                {lang}
              </button>
            ))}
          </div>
          )}
          <button onClick={() => onOpenChange(false)} className="w-6 h-6 text-[#101828] hover:text-gray-600 transition-colors flex items-center justify-center">
            <X size={18} />
          </button>
        </div>

        {/* Content */}
        <div className="w-full min-h-0 flex-1 overflow-y-auto pr-1 flex flex-col items-start gap-4 sm:gap-5 text-[#000]">
          
          {/* Photo and icon side by side */}
          <div className="grid w-full grid-cols-[1fr_120px] gap-4">
            <PictureBox label={t.categories.photoLabel} hint="JPG, PNG, WEBP · 20MB">
              <ImageField preview={imagePreview} onFile={handleFile} aspectRatio={1.08} className="aspect-[1.08]" />
            </PictureBox>
            <PictureBox label={t.categories.iconLabel} hint="JPG, PNG, WEBP, SVG">
              <ImageField preview={iconPreview} onFile={handleIconFile} allowSvg contain className="aspect-square" />
            </PictureBox>
          </div>

          <Field
            label={t.categories.nameLabel}
            required={activeTab === primaryLang}
            error={triedSave && !(names[primaryLang] || "").trim() ? t.categories.nameRequired : undefined}
            className="w-full"
          >
            <input
              type="text"
              value={names[activeTab] || ""}
              onChange={(e) => setNames((prev) => ({ ...prev, [activeTab]: e.target.value }))}
              placeholder={activeTab === primaryLang ? "Məs: Fitness" : `Name (${activeTab})`}
              className={cn(FIELD, triedSave && !(names[primaryLang] || "").trim() && FIELD_ERROR)}
            />
          </Field>

          {/* Lesson types: same list layout as the services of a subscription plan */}
          <div className="flex w-full flex-col gap-3">
            <div className="flex items-baseline justify-between">
              <h3 className="text-sm font-semibold text-[#14234b]">{t.categories.lessonTypesLabel}</h3>
              <span className="text-xs text-[#94a3b8] tabular-nums">{selectedLessonTypeIds.size}/{categoryLessonTypes.length}</span>
            </div>
            {categoryLessonTypes.length > 0 && (
              <ul className="flex flex-col divide-y divide-[rgb(1_23_41/0.06)] rounded-[6px] border border-[rgb(1_23_41/0.08)]">
                {categoryLessonTypes.map((lt) => {
                  const isSelected = selectedLessonTypeIds.has(lt.id);
                  return (
                    <li key={lt.id} className="group flex min-h-11 items-center gap-3 px-2">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={isSelected}
                        aria-label={lt.name}
                        onClick={() => toggleLessonType(lt.id)}
                        className={cn(
                          "flex size-5 shrink-0 cursor-pointer items-center justify-center rounded-[4px] border transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#00b4cc]/40",
                          isSelected ? "border-[#00b4cc] bg-[#00b4cc] text-white" : "border-[rgb(1_23_41/0.18)] bg-white hover:border-[#00b4cc]",
                        )}
                      >
                        {isSelected && <Check size={13} className="stroke-[3]" />}
                      </button>
                      {editingLtId === lt.id ? (
                        <>
                          <input
                            autoFocus
                            value={editingLtValue}
                            onChange={(e) => setEditingLtValue(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                handleConfirmEditLessonType(lt);
                              } else if (e.key === "Escape") {
                                e.stopPropagation();
                                handleCancelEditLessonType();
                              }
                            }}
                            className="h-8 min-w-0 flex-1 rounded-[4px] border border-[#00b4cc] px-2 text-[13px] text-[#14234b] outline-none"
                          />
                          <RowButton label={t.common.save} tone="ok" disabled={!editingLtValue.trim() || isSubmittingLessonType} onClick={() => handleConfirmEditLessonType(lt)}>
                            <Check size={15} />
                          </RowButton>
                          <RowButton label={t.common.cancel} onClick={handleCancelEditLessonType}>
                            <X size={15} />
                          </RowButton>
                        </>
                      ) : (
                        <>
                          <span className="min-w-0 flex-1 truncate text-[13px] text-[#14234b]">{lessonTypeName(lt) || lt.name}</span>
                          <span className="flex gap-1 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
                            <RowButton label={t.common.edit} onClick={() => handleStartEditLessonType(lt)}>
                              <Pencil size={14} />
                            </RowButton>
                            <RowButton label={t.common.delete} tone="danger" onClick={() => handleDeleteLessonType(lt.id)}>
                              <Trash2 size={14} />
                            </RowButton>
                          </span>
                        </>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
            <div className="flex gap-2">
              <input
                value={newLessonTypeName}
                onChange={(e) => setNewLessonTypeName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), handleAddLessonTypeSubmit())}
                placeholder="Məs: Pilates"
                className="h-10 min-w-0 flex-1 rounded-[4px] border border-[rgb(1_23_41/0.12)] px-3 text-[13px] text-[#14234b] outline-none transition-[border-color,box-shadow] focus:border-[#00b4cc] focus:shadow-[0_0_0_3px_rgb(0_180_204/0.15)]"
              />
              <button
                type="button"
                onClick={handleAddLessonTypeSubmit}
                disabled={!newLessonTypeName.trim() || isSubmittingLessonType}
                className="flex h-10 cursor-pointer items-center gap-1.5 rounded-[4px] bg-[#14234b] px-4 text-[13px] font-medium text-white transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#00b4cc]/40 hover:bg-[#22356a] disabled:cursor-not-allowed disabled:opacity-30"
              >
                {isSubmittingLessonType ? <Loader2 className="animate-spin" size={15} /> : <Plus size={15} />} {t.common.add}
              </button>
            </div>
          </div>

        </div>

        {/* Footer */}
        <div className="flex w-full shrink-0 items-center justify-end gap-2 border-t border-[#ececed] pt-4">
          <button type="button" onClick={() => onOpenChange(false)} className={SECONDARY_BUTTON}>
            {t.common.cancel}
          </button>
          <button type="button" onClick={handleSave} className={cn(PRIMARY_BUTTON, "min-w-[120px]")}>
            {t.common.save}
          </button>
        </div>

      </div>
    </div>
  );
}