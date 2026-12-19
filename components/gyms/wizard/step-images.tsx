"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import { X, Edit3, Plus } from "lucide-react";
import { toast } from "sonner";
import { useGymStore } from "@/lib/store/gym-store";
import { useValidateGymStep5, useCategories } from "@/lib/query/gym-query";
import { cn } from "@/lib/utils";
import { CHOICE, CHOICE_ON, FIELD, Section, StepFooter, StepHeader } from "./wizard-ui";
import {
  ImagePrepareError,
  MAX_TOTAL_UPLOAD_BYTES,
  prepareUploadImage,
  totalFileBytes,
} from "@/lib/image/prepare-upload-image";

interface RoomPhotoState {
  id: string;
  photo: File | null;
  name: string;
  previewUrl: string | null;
  categoryId: number;
}

export function StepImages({ onNext }: { onNext?: () => void }) {
  const { step5Photos, setStep5Photos, step1Data } = useGymStore();
  const [mounted, setMounted] = useState(false);

  const { data: categoriesData } = useCategories();

  // Filter categories to only display those selected in Step 1
  const selectedCategories = useMemo(() => {
    return categoriesData?.items?.filter((c) => 
      (step1Data?.mainCategoryDetails || []).map(d => d.categoryId).includes(c.id) || 
      (step1Data?.subCategoryDetails || []).map(d => d.categoryId).includes(c.id)
    ) || [];
  }, [categoriesData, step1Data]);

  const [activeCategoryId, setActiveCategoryId] = useState<number | null>(null);

  // Category-specific cover files and preview URLs
  const [covers, setCovers] = useState<Record<number, File | null>>({});
  const [coverPreviews, setCoverPreviews] = useState<Record<number, string | null>>({});

  // Category-specific room slots
  const [roomPhotos, setRoomPhotos] = useState<Record<number, RoomPhotoState[]>>({});

  const coverInputRef = useRef<HTMLInputElement>(null);
  const roomInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const validateStep5 = useValidateGymStep5();

  // Initialize states on mount/loaded categories
  useEffect(() => {
    if (selectedCategories.length > 0 && Object.keys(roomPhotos).length === 0) {
      const initialCovers: Record<number, File | null> = {};
      const initialCoverPreviews: Record<number, string | null> = {};
      const initialRoomPhotos: Record<number, RoomPhotoState[]> = {};

      selectedCategories.forEach((cat) => {
        initialRoomPhotos[cat.id] = Array.from({ length: 9 }).map((_, i) => ({
          id: `rp-${cat.id}-${i}`,
          photo: null,
          name: "",
          previewUrl: null,
          categoryId: cat.id
        }));
      });

      if (step5Photos) {
        // Load category covers
        if (step5Photos.categoryCovers) {
          step5Photos.categoryCovers.forEach((cc) => {
            initialCovers[cc.categoryId] = cc.file;
            initialCoverPreviews[cc.categoryId] = URL.createObjectURL(cc.file);
          });
        }

        // Load rooms (rooms may be missing after partial store restore)
        ;(step5Photos.rooms ?? []).forEach((r) => {
          if (r.categoryId) {
            const list = initialRoomPhotos[r.categoryId];
            if (list) {
              const emptySlotIdx = list.findIndex(p => p.photo === null);
              if (emptySlotIdx !== -1) {
                list[emptySlotIdx] = {
                  id: `rp-${r.categoryId}-${emptySlotIdx}`,
                  photo: r.file,
                  name: r.name,
                  previewUrl: URL.createObjectURL(r.file),
                  categoryId: r.categoryId
                };
              }
            }
          }
        });

        // Also check if there's a global cover in store and set it on the main category if not already set
        if (step5Photos.cover && selectedCategories.length > 0) {
          const mainCatId = selectedCategories[0].id;
          if (!initialCovers[mainCatId]) {
            initialCovers[mainCatId] = step5Photos.cover;
            initialCoverPreviews[mainCatId] = URL.createObjectURL(step5Photos.cover);
          }
        }
      }

      setCovers(initialCovers);
      setCoverPreviews(initialCoverPreviews);
      setRoomPhotos(initialRoomPhotos);
      setActiveCategoryId(selectedCategories[0].id);
    }
  }, [selectedCategories, step5Photos]);

  useEffect(() => { setMounted(true); }, []);

  const handleCoverChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!activeCategoryId) return;
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      // Cover: keep a bit more detail; still JPEG-compress for ingress limits.
      const prepared = await prepareUploadImage(file);
      setCovers((prev) => ({ ...prev, [activeCategoryId]: prepared }));
      setCoverPreviews((prev) => {
        const old = prev[activeCategoryId];
        if (old) URL.revokeObjectURL(old);
        return { ...prev, [activeCategoryId]: URL.createObjectURL(prepared) };
      });
    } catch (err) {
      toast.error(err instanceof ImagePrepareError ? err.message : "Şəkil hazırlanmadı");
    }
  };

  const handleRoomPhotoChange = async (index: number, e: React.ChangeEvent<HTMLInputElement>) => {
    if (!activeCategoryId) return;
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const prepared = await prepareUploadImage(file);
      setRoomPhotos((prev) => {
        const catRooms = [...(prev[activeCategoryId] || [])];
        const oldUrl = catRooms[index]?.previewUrl;
        if (oldUrl) URL.revokeObjectURL(oldUrl);
        catRooms[index] = {
          ...catRooms[index],
          photo: prepared,
          previewUrl: URL.createObjectURL(prepared),
        };
        return { ...prev, [activeCategoryId]: catRooms };
      });
    } catch (err) {
      toast.error(err instanceof ImagePrepareError ? err.message : "Şəkil hazırlanmadı");
    }
  };

  const handleRemoveCover = () => {
    if (!activeCategoryId) return;
    setCovers(({ [activeCategoryId]: _gone, ...rest }) => rest);
    setCoverPreviews(({ [activeCategoryId]: old, ...rest }) => {
      if (old) URL.revokeObjectURL(old);
      return rest;
    });
  };

  // The "+" tile: fill the next empty slots, several files at once.
  const addRoomPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const categoryId = activeCategoryId;
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (!categoryId || !files.length) return;
    const free = (roomPhotos[categoryId] || []).filter((r) => !r.photo).length;
    if (files.length > free) toast.error(`Yalnız ${free} şəkil əlavə etmək olar, qalanları götürülmədi`);
    const prepared: File[] = [];
    for (const file of files.slice(0, free)) {
      try {
        prepared.push(await prepareUploadImage(file));
      } catch (err) {
        toast.error(err instanceof ImagePrepareError ? `${file.name}: ${err.message}` : `${file.name} hazırlanmadı`);
      }
    }
    if (!prepared.length) return;
    setRoomPhotos((prev) => {
      const queue = [...prepared];
      const catRooms = (prev[categoryId] || []).map((room) => {
        if (room.photo || !queue.length) return room;
        const photo = queue.shift()!;
        return { ...room, photo, previewUrl: URL.createObjectURL(photo) };
      });
      return { ...prev, [categoryId]: catRooms };
    });
  };

  const handleRoomNameChange = (index: number, val: string) => {
    if (!activeCategoryId) return;
    setRoomPhotos(prev => {
      const catRooms = [...(prev[activeCategoryId] || [])];
      catRooms[index] = { ...catRooms[index], name: val };
      return { ...prev, [activeCategoryId]: catRooms };
    });
  };

  const handleRemoveRoomPhoto = (index: number) => {
    if (!activeCategoryId) return;
    setRoomPhotos(prev => {
      const catRooms = [...(prev[activeCategoryId] || [])];
      if (catRooms[index].previewUrl) URL.revokeObjectURL(catRooms[index].previewUrl!);
      catRooms[index] = { 
        ...catRooms[index], 
        photo: null,
        previewUrl: null,
        name: "",
      };
      return { ...prev, [activeCategoryId]: catRooms };
    });
  };

  const currentRooms = activeCategoryId ? (roomPhotos[activeCategoryId] || []) : [];
  const activePhotosCount = currentRooms.filter(p => p.photo).length;
  const currentCoverPreview = activeCategoryId ? (coverPreviews[activeCategoryId] || null) : null;

  const handleNext = async () => {
    // 1. Validation checks
    for (const cat of selectedCategories) {
      if (!covers[cat.id]) {
        return toast.error(`Zəhmət olmasa "${cat.name}" kateqoriyası üçün Əsas şəkil yükləyin.`);
      }

      const catRooms = roomPhotos[cat.id] || [];
      const validRoomPhotos = catRooms.filter(p => p.photo !== null);
      const missingNames = validRoomPhotos.some(p => !p.name.trim());
      if (missingNames) {
        return toast.error(`"${cat.name}" kateqoriyasında yüklənmiş şəkillərin adlarını daxil edin.`);
      }
    }

    try {
      const formData = new FormData();
      const allRoomPhotosToSend: Array<{ name: string; file: File; categoryId: number }> = [];
      const categoryCoversToSend: Array<{ file: File; categoryId: number }> = [];

      selectedCategories.forEach((cat) => {
        const catCover = covers[cat.id];
        if (catCover) {
          categoryCoversToSend.push({
            file: catCover,
            categoryId: cat.id
          });
        }

        // Send normal room images
        const catRooms = roomPhotos[cat.id] || [];
        catRooms.forEach((p) => {
          if (p.photo) {
            allRoomPhotosToSend.push({
              name: p.name.trim(),
              file: p.photo,
              categoryId: cat.id
            });
          }
        });
      });

      // Set first selected category's cover as global coverPhoto for the gym
      const mainCatId = selectedCategories[0]?.id;
      const globalCoverPhoto = mainCatId ? covers[mainCatId] : null;

      // Ingress/gateway ~64MB — reject early with a clear message (multipart overhead too).
      const payloadBytes = totalFileBytes([
        globalCoverPhoto,
        ...categoryCoversToSend.map((c) => c.file),
        ...allRoomPhotosToSend.map((r) => r.file),
      ]);
      if (payloadBytes > MAX_TOTAL_UPLOAD_BYTES) {
        return toast.error(
          `Şəkillərin ümumi ölçüsü çox böyükdür (~${Math.round(payloadBytes / (1024 * 1024))}MB). Daha az və ya kiçik şəkil yükləyin.`,
        );
      }

      if (globalCoverPhoto) {
        formData.append("coverPhoto", globalCoverPhoto);
      }

      // Append category covers
      categoryCoversToSend.forEach((cc) => {
        formData.append("categoryCovers", cc.file);
        formData.append("categoryCoverCategoryIds", String(cc.categoryId));
      });

      // Append all room images to multipart payload
      allRoomPhotosToSend.forEach((r) => {
        formData.append("roomPhotos", r.file);
        formData.append("roomNames", r.name);
        formData.append("roomCategoryIds", String(r.categoryId));
      });

      await validateStep5.mutateAsync(formData);
      
      setStep5Photos({
        cover: globalCoverPhoto,
        categoryCovers: categoryCoversToSend,
        rooms: allRoomPhotosToSend
      });

      onNext?.();
    } catch (err: any) {
      const msg = String(err?.response?.data?.message || err?.message || "");
      if (/failed to fetch|networkerror|err_failed/i.test(msg)) {
        toast.error(
          "Şəkillər göndərilmədi (şəbəkə/ölçü limiti). Daha az şəkil yükləyin və ya yenidən daxil olun.",
        );
      } else {
        toast.error(msg || "Xəta baş verdi");
      }
    }
  };

  const isPending = validateStep5.isPending;

  if (!mounted) return null;

  const resetAll = () => {
    const { resetStep5Photos } = useGymStore.getState();
    resetStep5Photos();
    setCovers({});
    setCoverPreviews({});

    const freshRooms: Record<number, RoomPhotoState[]> = {};
    selectedCategories.forEach((cat) => {
      freshRooms[cat.id] = Array.from({ length: 9 }).map((_, i) => ({
        id: `rp-${cat.id}-${i}`,
        photo: null,
        name: "",
        previewUrl: null,
        categoryId: cat.id
      }));
    });
    setRoomPhotos(freshRooms);
  };

  const ICON_BTN = "flex h-7 w-7 cursor-pointer items-center justify-center rounded-[4px] bg-white shadow-sm transition-colors hover:bg-[#f6f8fa]";
  const ACCEPT = "image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif";

  return (
    <div className="flex w-full flex-col gap-6 animate-in fade-in duration-300">
      <StepHeader title="Şəkillər" hint="Hər kateqoriya üçün zalın şəkillərini yükləyin" />

      <Section title="Kateqoriya seçimi">
        <div className="flex flex-wrap gap-2">
          {selectedCategories.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setActiveCategoryId(c.id)}
              className={cn(CHOICE, activeCategoryId === c.id && CHOICE_ON)}
            >
              {c.name}
            </button>
          ))}
        </div>
      </Section>

      {activeCategoryId && (
        <>
          <Section
            title={`${selectedCategories.find((c) => c.id === activeCategoryId)?.name ?? ""} şəkilləri`}
            hint={`Əsas şəkil tələb olunur, digərləri istəyə bağlıdır (${activePhotosCount} / 9). Bir dəfəyə bir neçə şəkil seçə bilərsiniz. JPG, PNG, WEBP və ya HEIC.`}
          >
            <input type="file" ref={coverInputRef} className="hidden" accept={ACCEPT} onChange={handleCoverChange} />
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
              <div className="flex min-w-0 flex-col gap-1.5">
                {currentCoverPreview ? (
                  <div className="group relative aspect-[4/3] overflow-hidden rounded-[6px] border-2 border-[#00b4cc]">
                    <img src={currentCoverPreview} alt="Əsas şəkil" className="h-full w-full object-cover" />
                    <div className="absolute top-1.5 right-1.5 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                      <button type="button" title="Dəyiş" aria-label="Əsas şəkli dəyiş" onClick={() => coverInputRef.current?.click()} className={cn(ICON_BTN, "text-[#14234b]")}>
                        <Edit3 size={14} />
                      </button>
                      <button type="button" title="Sil" aria-label="Əsas şəkli sil" onClick={handleRemoveCover} className={cn(ICON_BTN, "text-[#e5484d]")}>
                        <X size={14} />
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => coverInputRef.current?.click()}
                    className="flex aspect-[4/3] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[6px] border-2 border-dashed border-[#00b4cc]/60 bg-[#00b4cc]/[0.04] text-[#00808f] transition-colors hover:border-[#00b4cc] hover:bg-[#00b4cc]/[0.08]"
                  >
                    <Plus size={24} />
                    <span className="text-[12.5px] font-semibold">Əsas şəkil</span>
                  </button>
                )}
                <span className="flex h-9 items-center text-[13px] font-semibold text-[#14234b]">
                  Əsas şəkil<span className="ml-0.5 text-[#e5484d]">*</span>
                </span>
              </div>
              {currentRooms.map((room, index) =>
                room.previewUrl ? (
                  <div key={room.id} className="flex min-w-0 flex-col gap-1.5">
                    <div className="group relative aspect-[4/3] overflow-hidden rounded-[6px] border border-[#e6ebf0]">
                      <img src={room.previewUrl} alt={room.name || `Şəkil ${index + 1}`} className="h-full w-full object-cover" />
                      <input
                        type="file"
                        ref={el => { roomInputRefs.current[room.id] = el }}
                        className="hidden"
                        accept={ACCEPT}
                        onChange={(e) => handleRoomPhotoChange(index, e)}
                      />
                      <div className="absolute top-1.5 right-1.5 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                        <button type="button" title="Dəyiş" aria-label="Şəkli dəyiş" onClick={() => roomInputRefs.current[room.id]?.click()} className={cn(ICON_BTN, "text-[#14234b]")}>
                          <Edit3 size={14} />
                        </button>
                        <button type="button" title="Sil" aria-label="Şəkli sil" onClick={() => handleRemoveRoomPhoto(index)} className={cn(ICON_BTN, "text-[#e5484d]")}>
                          <X size={14} />
                        </button>
                      </div>
                    </div>
                    <input
                      type="text"
                      placeholder="Ad (məs: SPA)"
                      aria-label={`Şəkil ${index + 1} adı`}
                      value={room.name}
                      onChange={(e) => handleRoomNameChange(index, e.target.value)}
                      className={cn(FIELD, "h-9 text-[13px]")}
                    />
                  </div>
                ) : null,
              )}
              {activePhotosCount < 9 ? (
                <div className="flex min-w-0 flex-col gap-1.5">
                <label className="flex aspect-[4/3] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[6px] border border-dashed border-[#c9d3dc] bg-[#fafbfc] text-[#476c8c] transition-colors hover:border-[#00b4cc] hover:bg-[#00b4cc]/[0.04] hover:text-[#00b4cc] focus-within:border-[#00b4cc]">
                  <input type="file" multiple accept={ACCEPT} onChange={addRoomPhotos} className="sr-only" />
                  <Plus size={24} />
                  <span className="text-[12.5px] font-medium">Şəkil əlavə et</span>
                </label>
                <span className="h-9" aria-hidden />
                </div>
              ) : null}
            </div>
          </Section>
        </>
      )}

      <StepFooter onReset={resetAll} onNext={handleNext} busy={isPending} />
    </div>
  );
}
