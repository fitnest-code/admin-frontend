"use client";

import { useObjectUrl } from "@/lib/hooks/use-object-url";
import { useState, useRef, useEffect, useMemo } from "react";
import { toast } from "sonner";
import { 
  useProfessions,
  useCategories,
  useGymDetailsAdmin
} from "@/lib/query/gym-query";
import { useCreateTrainer } from "@/lib/query/trainers";
import { useLessonTypes } from "@/lib/query/use-lesson-types";
import { useGymStore } from "@/lib/store/gym-store";
import { useQueryClient } from "@tanstack/react-query";
import { ImageCropper } from "@/components/ui/image-cropper";
import { createPortal } from "react-dom";
import { SuccessAnimationModal } from "@/components/ui/success-animation-modal";
import { TrainerFormView } from "./trainer-form-view";

export function AddTrainerModal({ onClose, isDashboard = false, gymId }: { onClose: () => void, isDashboard?: boolean, gymId?: number }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
    return () => setMounted(false);
  }, []);

  const fileRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  const storeGymId = useGymStore((state) => state.gymId);
  const id = gymId || storeGymId;

  const { data: professions } = useProfessions();
  const { mutate: createTrainerAPI, isPending: createPending } = useCreateTrainer(Number(id));
  
  const isPending = createPending;

  const [form, setForm] = useState({
    name: "",
    surname: "",
    phone: "",
    email: "",
  });

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const cropperSrc = useObjectUrl(cropFile);
  // Previews made here; one still held by the wizard store (saved) must outlive this modal.
  const madeUrl = useRef<string | null>(null);
  const saved = useRef(false);
  useEffect(() => () => { if (madeUrl.current && !saved.current) URL.revokeObjectURL(madeUrl.current); }, []);
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<Set<number>>(new Set());
  const [selectedLessonTypeIds, setSelectedLessonTypeIds] = useState<Set<number>>(new Set());
  const [modalConfig, setModalConfig] = useState<{
    isOpen: boolean;
    message: string;
    type: "success" | "error";
  }>({
    isOpen: false,
    message: "",
    type: "success",
  });

  


  const { step1Data, addStep2Trainer } = useGymStore();
  const { data: gymDetails } = useGymDetailsAdmin(id);
  const { lessonTypes: allLessonTypes } = useLessonTypes();
  const { data: categoriesData } = useCategories();

  // 1. Get only category IDs added in Step 1
  const activeCategoryIds = useMemo(() => {
    if (id && gymDetails) {
      const mainIds = gymDetails.mainCategories?.map((c: any) => c.id) || [];
      const subIds = gymDetails.subCategories?.map((c: any) => c.id) || [];
      return new Set<number>([...mainIds, ...subIds]);
    } else if (step1Data) {
      const mainIds = step1Data.mainCategoryDetails?.map((d) => d.categoryId) || [];
      const subIds = step1Data.subCategoryDetails?.map((d) => d.categoryId) || [];
      return new Set<number>([...mainIds, ...subIds]);
    }
    return new Set<number>();
  }, [id, gymDetails, step1Data]);

  // Existing gym: gym details already return each category with its lesson types,
  // so use them directly. Wizard: filter the global category list by step1 selection.
  const availableCategories = useMemo(() => {
    if (id && gymDetails) {
      const all = [...(gymDetails.mainCategories || []), ...(gymDetails.subCategories || [])];
      const byId = new Map(all.map((c) => [c.id, c]));
      return Array.from(byId.values());
    }
    return categoriesData?.items?.filter((c) => activeCategoryIds.has(c.id)) || [];
  }, [id, gymDetails, categoriesData, activeCategoryIds]);

  // 2. Load available lesson types for this gym/step1 selection (wizard branch only;
  // for an existing gym, lesson types come directly from each selected category below)
  const normalizeName = (name: string) => (name || "").trim().toLowerCase();
  const availableLessonTypes = useMemo(() => {
    return id
      ? []
      : (allLessonTypes?.filter((lt: any) => step1Data?.lessonTypeIds?.includes(lt.id)) || []);
  }, [id, allLessonTypes, step1Data]);

  const categoryHasLessonType = (category: any, ltId: number) => {
    return category.lessonTypes?.some((lt: any) => lt.id === ltId) ?? false;
  };

  // 3. Filter lesson types so we only display ones belonging to selectedCategories.
  // Existing gym: each category from /categories already carries its own catalog
  // lessonTypes with real IDs, so use them directly instead of an indirect gym-level pool.
  // Wizard (gym not yet created): keep restricting to what was chosen in step1.
  const activeLessonTypes = useMemo(() => {
    if (selectedCategoryIds.size === 0) return [];
    const selectedCats = availableCategories.filter((c) => selectedCategoryIds.has(c.id));
    if (id) {
      const byId = new Map<number, any>();
      selectedCats.forEach((c) => (c.lessonTypes || []).forEach((lt: any) => byId.set(lt.id, lt)));
      return Array.from(byId.values());
    }
    const allowedNames = new Set(
      selectedCats.flatMap((c) => c.lessonTypes || []).map((lt: any) => normalizeName(lt.name))
    );
    return availableLessonTypes.filter((lt: any) => allowedNames.has(normalizeName(lt.name)));
  }, [id, availableLessonTypes, availableCategories, selectedCategoryIds]);

  // Clean up selected lesson types if their categories are deselected
  const toggleCategory = (catId: number) => {
    setSelectedCategoryIds((prev) => {
      const next = new Set(prev);
      if (next.has(catId)) {
        next.delete(catId);
        const removedCategory = availableCategories.find((c) => c.id === catId);
        if (removedCategory && removedCategory.lessonTypes) {
          setSelectedLessonTypeIds((prevLts) => {
            const nextLts = new Set(prevLts);
            for (const ltId of prevLts) {
              const belongsToRemaining = availableCategories
                .filter((c) => c.id !== catId && next.has(c.id))
                .some((c) => categoryHasLessonType(c, ltId));
              if (!belongsToRemaining && categoryHasLessonType(removedCategory, ltId)) {
                nextLts.delete(ltId);
              }
            }
            return nextLts;
          });
        }
      } else {
        next.add(catId);
      }
      return next;
    });
  };

  const toggleLessonType = (ltId: number) => {
    setSelectedLessonTypeIds((prev) => {
      const next = new Set(prev);
      if (next.has(ltId)) {
        next.delete(ltId);
      } else {
        next.add(ltId);
      }
      return next;
    });
  };

  const selectedLessonTypesList = activeLessonTypes.filter((lt: any) => selectedLessonTypeIds.has(lt.id));

  // Empty when nothing is picked: it is also saved as the trainer's subtitle in the list.
  let dropdownLabel = "";
  if (selectedLessonTypesList.length === 1) {
    dropdownLabel = selectedLessonTypesList[0].name;
  } else if (selectedLessonTypesList.length > 1) {
    dropdownLabel = `${selectedLessonTypesList[0].name} +${selectedLessonTypesList.length - 1}`;
  }

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
    if (!allowedTypes.includes(file.type)) {
      toast.error("Yalnız JPG, PNG və WEBP formatında şəkil seçə bilərsiniz");
      e.target.value = "";
      return;
    }

    if (file.size > 20 * 1024 * 1024) {
      toast.error("Şəkil ölçüsü maksimum 20MB olmalıdır");
      e.target.value = "";
      return;
    }

    setCropFile(file);
    e.target.value = "";
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!id && isDashboard) return toast.error("Zal ID tapılmadı.");
    if (!selectedFile) return; // the form shows the photo error

    const professionNameDisplay = dropdownLabel;

    if (isDashboard) {
      createTrainerAPI(
        {
          ...form,
          professionId: undefined,
          photo: selectedFile,
          lessonTypeIds: Array.from(selectedLessonTypeIds),
        },
        {
          onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["gym-trainers"] });
            setModalConfig({ isOpen: true, message: "Məşqçi uğurla əlavə edildi!", type: "success" });
          },
          onError: (err: any) => {
            setModalConfig({ isOpen: true, message: err?.response?.data?.message || err?.message || "Xəta baş verdi", type: "error" });
          }
        }
      );
    } else {
      addStep2Trainer({
        ...form,
        professionId: "",
        photo: selectedFile,
        preview: preview!,
        professionName: professionNameDisplay,
        lessonTypeIds: Array.from(selectedLessonTypeIds),
      });
      saved.current = true;
      onClose();
    }
  };

  if (!mounted) return null;

  return createPortal(
    <TrainerFormView
      title="Məşqçi əlavə et"
      form={form}
      setForm={setForm}
      fileRef={fileRef}
      onPhotoChange={handlePhotoChange}
      preview={preview}
      categories={availableCategories}
      selectedCategoryIds={selectedCategoryIds}
      onToggleCategory={toggleCategory}
      lessonTypes={activeLessonTypes}
      selectedLessonTypeIds={selectedLessonTypeIds}
      onToggleLessonType={toggleLessonType}
      lessonTypeSummary={dropdownLabel}
      onSubmit={handleSave}
      onClose={onClose}
      busy={isPending}
      requirePhoto
    >
        {cropperSrc && (
          <ImageCropper
            imageSrc={cropperSrc}
            onCrop={(croppedFile) => {
              setSelectedFile(croppedFile);
              if (madeUrl.current) URL.revokeObjectURL(madeUrl.current);
              madeUrl.current = URL.createObjectURL(croppedFile);
              setPreview(madeUrl.current);
              setCropFile(null);
            }}
            onCancel={() => setCropFile(null)}
          />
        )}
        <SuccessAnimationModal 
          isOpen={modalConfig.isOpen}
          onClose={() => {
            setModalConfig(prev => ({ ...prev, isOpen: false }));
            if (modalConfig.type === "success") {
              onClose();
            }
          }}
          message={modalConfig.message}
          type={modalConfig.type}
        />
    </TrainerFormView>,
    document.body
  );
}
