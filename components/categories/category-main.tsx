"use client";

import { useState } from "react";
import { Plus, Pencil, Trash2, Loader2 } from "lucide-react";
import CategoryModal, { CategoryFormData } from "./modals/category-add-modal";
import { ConfirmDeleteModal } from "../gyms/modals/confirm-delete-modal";
import { ErrorToastModal } from "./modals/error-toast-modal";
import { SuccessAnimationModal } from "../ui/success-animation-modal";
import { useCategories } from "@/lib/query/add-category";
import { CustomerPagination as Pagination } from "../customers/list/customer-list-table";
import { apiPost } from "@/lib/api/client";

import { useT, useI18nStore } from "@/lib/i18n";
import { PRIMARY_BUTTON } from "../gyms/wizard/wizard-ui";

export default function CategoriesPage() {
  const t = useT();
  const selectedLang = useI18nStore((s) => s.locale);
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const { categories, isLoading, refetch, createCategory, updateCategory, deleteCategory } = useCategories(selectedLang, page, pageSize);
  const [modalOpen, setModalOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<any | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  
  const [modalConfig, setModalConfig] = useState<{ isOpen: boolean; message: string; type: "success" | "error" }>({
    isOpen: false,
    message: "",
    type: "success",
  });

  const categoryItems = Array.isArray(categories) 
    ? categories 
    : ((categories as any)?.content || (categories as any)?.data || (categories as any)?.items || []);

  const handleSave = async (formData: CategoryFormData) => {
    try {
      let categoryId: number | undefined;
      if (editTarget) {
        const res: any = await updateCategory({ 
          id: editTarget.id, 
          name: formData.name, 
          photo: formData.photo,
          icon: formData.icon,
          lessonTypeIds: formData.lessonTypeIds 
        });
        categoryId = res?.id || editTarget.id;
        setModalConfig({ isOpen: true, message: t.categories.updated, type: "success" });
      } else {
        const res: any = await createCategory({ 
          name: formData.name, 
          photo: formData.photo,
          icon: formData.icon,
          lessonTypeIds: formData.lessonTypeIds 
        });
        categoryId = res?.id;
        setModalConfig({ isOpen: true, message: t.categories.created, type: "success" });
      }

      if (categoryId && formData.translations && formData.translations.length > 0) {
        const translationPayload = formData.translations.map((tr) => ({
          entityType: "CATEGORY",
          entityId: String(categoryId),
          fieldName: "name",
          languageCode: tr.languageCode,
          fieldValue: tr.fieldValue,
        }));
        await apiPost("/admin/translations/bulk", translationPayload);
      }

      setModalOpen(false);
      setEditTarget(null);
    } catch (err: any) {
      console.error("Save error:", err);
      const msg = err?.response?.data?.error?.message || err?.message || t.categories.saveFailed;
      setModalConfig({ isOpen: true, message: msg, type: "error" });
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-[400px]">
        <Loader2 className="animate-spin text-[#00B5D1]" size={40} />
      </div>
    );
  }

  return (
    <div className="w-full p-4 font-sans">

      <div className="w-full rounded-[6px] bg-white border border-[#ececed] flex flex-col items-start px-5 py-4">
        <div className="w-full border-b border-[#ececed] flex items-center justify-between pb-3 gap-5">
          <h2 className="text-[16px] font-semibold leading-[24px] text-black">{t.categories.existing}</h2>
          <button
            onClick={() => {
              setEditTarget(null);
              setModalOpen(true);
            }}
            className={PRIMARY_BUTTON}
          >
            <Plus size={16} /> {t.categories.addCategory}
          </button>
        </div>

        <div className="w-full flex flex-col items-start gap-6 mt-4">

          <div className="w-full grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-4">
            {categoryItems?.map((cat: any) => (
              <div key={cat.id} className="group flex flex-col overflow-hidden rounded-[6px] border border-[#e6ebf0] bg-white transition-shadow hover:shadow-md">
                <button
                  type="button"
                  onClick={() => { setEditTarget(cat); setModalOpen(true); }}
                  className="relative aspect-[1.08] w-full cursor-pointer bg-[#f3f6f8]"
                  aria-label={`${t.common.edit}: ${cat.name}`}
                >
                  {cat.photoUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={cat.photoUrl} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                  )}
                  <span className="absolute inset-0 bg-[#0b1a2b]/0 transition-colors group-hover:bg-[#0b1a2b]/25" />
                </button>
                <div className="flex items-center gap-2 px-3 py-2.5">
                  {cat.iconUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={cat.iconUrl} alt="" loading="lazy" className="size-5 shrink-0 object-contain" />
                  )}
                  <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-[#14234b]">{cat.name}</span>
                  <button
                    type="button"
                    onClick={() => { setEditTarget(cat); setModalOpen(true); }}
                    title={t.common.edit}
                    className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-[4px] text-[#6a7282] transition-colors hover:bg-[#00b4cc]/10 hover:text-[#00a3b8]"
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(cat)}
                    title={t.common.delete}
                    className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-[4px] text-[#6a7282] transition-colors hover:bg-[#e5484d]/10 hover:text-[#e5484d]"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="w-full border-t border-[#ececed] pt-4 mt-2">
            <Pagination 
              total={(categories as any)?.total || categoryItems.length} 
              page={page} 
              perPage={pageSize} 
              onChange={setPage} 
            />
          </div>
        </div>
      </div>

      <CategoryModal
        open={modalOpen}
        onOpenChange={(open) => {
          setModalOpen(open);
          if (!open) setEditTarget(null);
        }}
        onSave={handleSave}
        initialData={editTarget ? { 
          id: editTarget.id,
          name: editTarget.name, 
          image: editTarget.photoUrl, 
          iconUrl: editTarget.iconUrl, 
          lessonTypes: editTarget.lessonTypes 
        } : undefined}
        mode={editTarget ? "edit" : "create"}
      />

      {deleteTarget && (
        <ConfirmDeleteModal
          name={deleteTarget.name}
          isLoading={isDeleting}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={async () => {
            try {
              setIsDeleting(true);
              await deleteCategory(deleteTarget.id);
              setDeleteTarget(null);
              setModalConfig({ isOpen: true, message: t.categories.deleted, type: "success" });
            } catch (err: any) {
              console.error("Delete error:", err);
              const msg = err?.response?.data?.error?.message || err?.error?.message || err?.message || t.categories.deleteError;
              setDeleteTarget(null);
              setModalConfig({ isOpen: true, message: msg, type: "error" });
            } finally {
              setIsDeleting(false);
            }
          }}
        />
      )}

      <SuccessAnimationModal 
        isOpen={modalConfig.isOpen} 
        onClose={() => setModalConfig(prev => ({ ...prev, isOpen: false }))} 
        message={modalConfig.message}
        type={modalConfig.type}
      />
    </div>
  );
}