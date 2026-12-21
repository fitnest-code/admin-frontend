"use client";

import { useState } from "react";
import { Plus, Pencil, Trash2, Dumbbell, Loader2 } from "lucide-react";
import { ListSearch } from "../ui/list-toolbar";
import { PRIMARY_BUTTON } from "../gyms/wizard/wizard-ui";

import { useGoals, IGoal } from "@/lib/query/goal-query";
import GoalModal, { GoalFormData } from "./modals/goal-modal";
import { SuccessAnimationModal } from "../ui/success-animation-modal";
import { ConfirmDeleteModal } from "../gyms/modals/confirm-delete-modal";
import { useI18nStore, useT } from "@/lib/i18n";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { TablePagination } from "../ui/table-pagination";

export default function GoalsMain() {
  const t = useT();
  const selectedLang = useI18nStore((s) => s.locale);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(24);
  const debounced = useDebouncedValue(search.trim());
  const { goals, total, isLoading, createGoal, updateGoal, deleteGoal, updateTranslations } = useGoals(selectedLang, { page, size: perPage, search: debounced });

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"create" | "edit">("create");
  const [selectedGoal, setSelectedGoal] = useState<IGoal | null>(null);

  const [goalToDelete, setGoalToDelete] = useState<IGoal | null>(null);

  const [toastModal, setToastModal] = useState<{ open: boolean; message: string; type: "success" | "error" }>({
    open: false,
    message: "",
    type: "success",
  });

  const handleSave = async (data: GoalFormData, translations?: Record<string, Record<string, string>>) => {
    try {
      if (modalMode === "create") {
        await createGoal.mutateAsync({
          code: data.code,
          title: data.title,
          subtitle: data.subtitle,
          image: data.image,
        });
        
        if (translations) {
          const translationPayload: any[] = [];
          Object.entries(translations).forEach(([languageCode, fields]) => {
            if (fields?.title) {
              translationPayload.push({
                entityType: "GoalReference",
                entityId: data.code,
                fieldName: "title",
                languageCode,
                fieldValue: fields.title,
              });
            }
            if (fields?.subtitle) {
              translationPayload.push({
                entityType: "GoalReference",
                entityId: data.code,
                fieldName: "subtitle",
                languageCode,
                fieldValue: fields.subtitle,
              });
            }
          });
          if (translationPayload.length > 0) {
            await updateTranslations.mutateAsync(translationPayload);
          }
        }

        setToastModal({ open: true, message: t.goals.added, type: "success" });
      } else {
        await updateGoal.mutateAsync({
          code: data.code,
          title: data.title,
          subtitle: data.subtitle,
          image: data.image,
        });

        if (translations) {
          const translationPayload: any[] = [];
          Object.entries(translations).forEach(([languageCode, fields]) => {
            if (fields?.title) {
              translationPayload.push({
                entityType: "GoalReference",
                entityId: data.code,
                fieldName: "title",
                languageCode,
                fieldValue: fields.title,
              });
            }
            if (fields?.subtitle) {
              translationPayload.push({
                entityType: "GoalReference",
                entityId: data.code,
                fieldName: "subtitle",
                languageCode,
                fieldValue: fields.subtitle,
              });
            }
          });
          if (translationPayload.length > 0) {
            await updateTranslations.mutateAsync(translationPayload);
          }
        }

        setToastModal({ open: true, message: t.goals.updated, type: "success" });
      }
      setIsModalOpen(false);
    } catch (error: any) {
      setToastModal({ open: true, message: error?.message || t.error.generic, type: "error" });
    }
  };

  const handleDelete = async () => {
    if (!goalToDelete) return;
    try {
      await deleteGoal.mutateAsync(goalToDelete.code);
      setToastModal({ open: true, message: t.goals.deleted, type: "success" });
      setGoalToDelete(null);
    } catch (error: any) {
      setToastModal({ open: true, message: error?.message || t.error.generic, type: "error" });
    }
  };

  const openEdit = (goal: IGoal) => {
    setModalMode("edit");
    setSelectedGoal(goal);
    setIsModalOpen(true);
  };

  return (
    <div className="w-full p-4 font-sans">
      <div className="w-full rounded-[6px] bg-white border border-[#ececed] flex flex-col items-start px-5 py-4">
        <div className="w-full border-b border-[#ececed] flex items-center justify-between pb-3 gap-5">
          <h2 className="text-[16px] font-semibold leading-[24px] text-black">{t.goals.title}</h2>
          <div className="flex items-center gap-3">
            <div className="w-64">
              <ListSearch value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder={t.common.search} />
            </div>
            <button
              type="button"
              onClick={() => {
                setModalMode("create");
                setSelectedGoal(null);
                setIsModalOpen(true);
              }}
              className={PRIMARY_BUTTON}
            >
              <Plus size={16} /> {t.goals.addGoal}
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center w-full h-[400px]">
            <Loader2 className="size-6 animate-spin text-[#00b4cc]" />
          </div>
        ) : goals?.length === 0 ? (
          <div className="flex flex-col items-center justify-center w-full h-[400px] text-[#717182]">
            <Dumbbell className="w-12 h-12 mb-4 opacity-20" />
            <p>{t.goals.noGoals}</p>
          </div>
        ) : (
          <div className="w-full flex flex-col items-start gap-6 mt-4">
            <div className="w-full grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-4">
              {goals?.map((goal: IGoal) => (
                <div key={goal.code} className="group flex flex-col overflow-hidden rounded-[6px] border border-[#e6ebf0] bg-white transition-shadow hover:shadow-md">
                  <button
                    type="button"
                    onClick={() => openEdit(goal)}
                    className="relative aspect-[1.08] w-full cursor-pointer bg-[#f3f6f8]"
                    aria-label={`${t.common.edit}: ${goal.title}`}
                  >
                    {goal.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={goal.imageUrl} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                    ) : (
                      <Dumbbell className="absolute inset-0 m-auto size-10 text-[#cbd5e1]" />
                    )}
                    <span className="absolute inset-0 bg-[#0b1a2b]/0 transition-colors group-hover:bg-[#0b1a2b]/25" />
                    <span className="absolute left-2 top-2 rounded-[4px] bg-white/90 px-1.5 py-0.5 text-[10.5px] font-medium text-[#006b79]">{goal.code}</span>
                  </button>
                  <div className="flex items-center gap-2 px-3 py-2.5">
                    <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-[#14234b]" title={goal.title}>{goal.title}</span>
                    <button
                      type="button"
                      onClick={() => openEdit(goal)}
                      title={t.common.edit}
                      className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-[4px] text-[#6a7282] transition-colors hover:bg-[#00b4cc]/10 hover:text-[#00a3b8]"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setGoalToDelete(goal)}
                      title={t.common.delete}
                      className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-[4px] text-[#6a7282] transition-colors hover:bg-[#e5484d]/10 hover:text-[#e5484d]"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <TablePagination
                className="w-full"
                total={total}
                page={page}
                perPage={perPage}
                perPageOptions={[12, 24, 48, 96]}
                onChange={setPage}
                onPerPageChange={(n) => { setPerPage(n); setPage(1); }}
              />
          </div>
        )}
      </div>

      <GoalModal
        open={isModalOpen}
        onOpenChange={setIsModalOpen}
        onSave={handleSave}
        mode={modalMode}
        initialData={selectedGoal || undefined}
        t={t}
        isLoading={createGoal.isPending || updateGoal.isPending}
      />

      {goalToDelete && (
        <ConfirmDeleteModal
          name={goalToDelete.title}
          onConfirm={handleDelete}
          onCancel={() => setGoalToDelete(null)}
          isLoading={deleteGoal.isPending}
        />
      )}

      <SuccessAnimationModal
        isOpen={toastModal.open}
        onClose={() => setToastModal({ ...toastModal, open: false })}
        message={toastModal.message}
        type={toastModal.type}
      />
    </div>
  );
}