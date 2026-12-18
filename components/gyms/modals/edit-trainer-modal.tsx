"use client";

import { useObjectUrl } from "@/lib/hooks/use-object-url";
import { useState, useRef, useEffect, useMemo } from "react";
import { toast } from "sonner";
import { useProfessions, useCategories, useGymDetailsAdmin } from "@/lib/query/gym-query";
import { useLessonTypes } from "@/lib/query/use-lesson-types";
import { useGymStore } from "@/lib/store/gym-store";
import { useUpdateTrainer } from "@/lib/query/trainers";
import { useQueryClient } from "@tanstack/react-query";
import { createPortal } from "react-dom";
import { ImageCropper } from "@/components/ui/image-cropper";
import { SuccessAnimationModal } from "@/components/ui/success-animation-modal";
import { TrainerFormView } from "./trainer-form-view";

interface EditTrainerModalProps {
  onClose: () => void;
  trainer: any;
  index: number;
  isDashboard?: boolean;
}

export function EditTrainerModal({ onClose, trainer, index, isDashboard = false }: EditTrainerModalProps) {
  const [mounted, setMounted] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  const { gymId, step1Data, updateStep2Trainer } = useGymStore();
  const { data: professions } = useProfessions();
  const { data: categoriesData } = useCategories();
  const { data: gymDetails } = useGymDetailsAdmin(gymId);
  const { lessonTypes: allLessonTypes } = useLessonTypes();

  const updateTrainerMutation = useUpdateTrainer(Number(gymId));

  // 1. Get only category IDs added in Step 1
  const activeCategoryIds = useMemo(() => {
    if (gymId && gymDetails) {
      const mainIds = gymDetails.mainCategories?.map((c: any) => c.id) || [];
      const subIds = gymDetails.subCategories?.map((c: any) => c.id) || [];
      return new Set<number>([...mainIds, ...subIds]);
    } else if (step1Data) {
      const mainIds = step1Data.mainCategoryDetails?.map((d) => d.categoryId) || [];
      const subIds = step1Data.subCategoryDetails?.map((d) => d.categoryId) || [];
      return new Set<number>([...mainIds, ...subIds]);
    }
    return new Set<number>();
  }, [gymId, gymDetails, step1Data]);

  // Existing gym: gym details already return each category with its lesson types,
  // so use them directly. Wizard: filter the global category list by step1 selection.
  const availableCategories = useMemo(() => {
    if (gymId && gymDetails) {
      const all = [...(gymDetails.mainCategories || []), ...(gymDetails.subCategories || [])];
      const byId = new Map(all.map((c) => [c.id, c]));
      return Array.from(byId.values());
    }
    return categoriesData?.items?.filter((c) => activeCategoryIds.has(c.id)) || [];
  }, [gymId, gymDetails, categoriesData, activeCategoryIds]);

  // 2. Load available lesson types for this gym/step1 selection (wizard branch only;
  // for an existing gym, lesson types come directly from each selected category below)
  const normalizeName = (name: string) => (name || "").trim().toLowerCase();
  const availableLessonTypes = useMemo(() => {
    return gymId
      ? []
      : (allLessonTypes?.filter((lt: any) => step1Data?.lessonTypeIds?.includes(lt.id)) || []);
  }, [gymId, allLessonTypes, step1Data]);

  const categoryHasLessonType = (category: any, ltId: number) => {
    return category.lessonTypes?.some((lt: any) => lt.id === ltId) ?? false;
  };

  const [form, setForm] = useState({
    name: trainer.name || "",
    surname: trainer.surname || "",
    phone: trainer.phone || "",
    email: trainer.email || "",
  });

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(
    trainer.picture 
      ? (trainer.picture.startsWith("http") || trainer.picture.startsWith("/") ? trainer.picture : `/api/v1/media/stream/${trainer.picture}`)
      : (trainer.preview || null)
  );
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<Set<number>>(new Set());
  const [selectedLessonTypeIds, setSelectedLessonTypeIds] = useState<Set<number>>(
    new Set(trainer.lessonTypeIds || [])
  );
  const [modalConfig, setModalConfig] = useState<{
    isOpen: boolean;
    message: string;
    type: "success" | "error";
  }>({
    isOpen: false,
    message: "",
    type: "success",
  });
  const [cropFile, setCropFile] = useState<File | null>(null);
  const cropperSrc = useObjectUrl(cropFile);
  // Previews made here; one still held by the wizard store (saved) must outlive this modal.
  const madeUrl = useRef<string | null>(null);
  const saved = useRef(false);
  useEffect(() => () => { if (madeUrl.current && !saved.current) URL.revokeObjectURL(madeUrl.current); }, []);



  // Auto-detect and pre-select categories based on trainer's current lessonTypeIds
  useEffect(() => {
    if (trainer.lessonTypeIds && availableCategories.length > 0 && selectedCategoryIds.size === 0) {
      const initialCatIds = new Set<number>();
      trainer.lessonTypeIds.forEach((ltId: number) => {
        const matchingCat = availableCategories.find(c => categoryHasLessonType(c, ltId));
        if (matchingCat) {
          initialCatIds.add(matchingCat.id);
        }
      });
      if (initialCatIds.size > 0) {
        setSelectedCategoryIds(initialCatIds);
      }
    }
  }, [trainer.lessonTypeIds, availableCategories, selectedCategoryIds]);

  // 3. Filter lesson types so we only display ones belonging to selectedCategories.
  // Existing gym: each category from gym details carries its own catalog lessonTypes
  // with real IDs, so use them directly. Wizard: restrict to what was chosen in step1.
  const activeLessonTypes = useMemo(() => {
    if (selectedCategoryIds.size === 0) return [];
    const selectedCats = availableCategories.filter((c) => selectedCategoryIds.has(c.id));
    if (gymId) {
      const byId = new Map<number, any>();
      selectedCats.forEach((c) => (c.lessonTypes || []).forEach((lt: any) => byId.set(lt.id, lt)));
      return Array.from(byId.values());
    }
    const allowedNames = new Set(
      selectedCats.flatMap((c) => c.lessonTypes || []).map((lt: any) => normalizeName(lt.name))
    );
    return availableLessonTypes.filter((lt: any) => allowedNames.has(normalizeName(lt.name)));
  }, [gymId, availableLessonTypes, availableCategories, selectedCategoryIds]);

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

  useEffect(() => {
    setMounted(true);
    return () => setMounted(false);
  }, []);

  const isDirty = useMemo(() => {
    const origLessons = [...(trainer.lessonTypeIds || [])].sort().join(",");
    const currLessons = Array.from(selectedLessonTypeIds).sort().join(",");
    
    // Check if category selection changed from initial
    const initialCatIds = new Set<number>();
    if (trainer.lessonTypeIds && availableCategories.length > 0) {
      trainer.lessonTypeIds.forEach((ltId: number) => {
        const matchingCat = availableCategories.find(c => categoryHasLessonType(c, ltId));
        if (matchingCat) initialCatIds.add(matchingCat.id);
      });
    }
    const origCats = Array.from(initialCatIds).sort().join(",");
    const currCats = Array.from(selectedCategoryIds).sort().join(",");

    return (
      form.name !== (trainer.name || "") ||
      form.surname !== (trainer.surname || "") ||
      (form.phone || "") !== (trainer.phone || "") ||
      (form.email || "") !== (trainer.email || "") ||
      selectedFile !== null ||
      origLessons !== currLessons ||
      origCats !== currCats
    );
  }, [form, selectedFile, selectedLessonTypeIds, selectedCategoryIds, trainer, availableCategories]);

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
    if (!isDirty) return;


    const professionNameDisplay = dropdownLabel;
    
    if (isDashboard) {
      updateTrainerMutation.mutate({
        trainerId: Number(trainer.trainer_id || trainer.id),
        data: {
          name: form.name,
          surname: form.surname,
          professionId: trainer.profession?.id,
          phone: form.phone,
          email: form.email,
          photo: selectedFile || undefined,
          lessonTypeIds: Array.from(selectedLessonTypeIds)
        }
      }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ["gym-trainers", Number(gymId)] });
          setModalConfig({ isOpen: true, message: "Məşqçi məlumatları yeniləndi", type: "success" });
        },
        onError: (err: any) => {
          setModalConfig({ isOpen: true, message: err?.response?.data?.message || err?.message || "Xəta baş verdi", type: "error" });
        }
      });
    } else {
      updateStep2Trainer(index, {
        ...form,
        professionId: "",
        photo: selectedFile || trainer.photo, // keep the current photo unless a new one was picked
        preview: preview || "",
        professionName: professionNameDisplay,
        lessonTypeIds: Array.from(selectedLessonTypeIds)
      });
      saved.current = true;
      onClose();
    }
  };

  const isPending = updateTrainerMutation.isPending;

  if (!mounted) return null;

  return createPortal(
    <TrainerFormView
      title="Məşqçi məlumatları"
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
      saveDisabled={!isDirty}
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
