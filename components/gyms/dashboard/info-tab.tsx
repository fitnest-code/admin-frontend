"use client";

import { useGeocodeSearch } from "@/lib/hooks/use-geocode-search";
import { useState, useEffect, useRef, useMemo } from "react";
import { Upload, Trash2, ChevronDown, Pencil, Loader2, Copy, Check, X } from "lucide-react";
import { StepFooter } from "@/components/gyms/wizard/wizard-ui"
import { PhoneInput } from "@/components/ui/phone-input"
import { LangSwitch } from "@/components/ui/lang-switch";
import { cn } from "@/lib/utils";
import { 
  useGymDetailsAdmin, 
  useUpdateGymDetails, 
  useCategories,
  useUpdateGymCover,
  useAddGymRoomImages,
  useDeleteGymRoom,
  useUpdateGymRoomName
} from "@/lib/query/gym-query";
import { useGetAddressByCoords } from "@/lib/query/location-query";
import LocationPickerMap from "@/components/ui/location-picker-map";
import { SuccessAnimationModal } from "@/components/ui/success-animation-modal";
import { useI18nStore } from "@/lib/i18n";
import { toast } from "sonner";
import { AZ_CITIES, BAKI_RAYONS, isBakiCity } from "@/lib/constants/az-cities";
import { apiGet, apiPost } from "@/lib/api/client";
import { useLanguages } from "@/lib/query/use-languages";

interface InfoTabProps {
  gymId?: number | string
}

const getImageUrl = (urlOrFsId: string | undefined | null) => {
  if (!urlOrFsId) return "";
  if (urlOrFsId.startsWith("http") || urlOrFsId.startsWith("/")) return urlOrFsId;
  return `/api/v1/media/stream/${urlOrFsId}`;
};

const LOCAL_TRANSLATIONS: Record<string, Record<string, string>> = {
  AZ: {
    basicInfo: "Əsas məlumat",
    loading: "Yüklənir...",
    dataNotFound: "Məlumat tapılmadı",
    gymInfo: "Zal məlumatları",
    category: "Kateqoriya",
    select: "Seçin",
    notSpecified: "Göstərilməyib",
    gymName: "Zal adı",
    about: "Haqqında",
    gymPhotos: "Zal şəkilləri",
    coverPhoto: "Cover Şəkil",
    uploadCover: "Upload cover",
    otherPhotos: "Digər şəkillər",
    noImage: "Şəkil yoxdur",
    namePlaceholder: "Ad (məs: SPA)",
    contact: "Əlaqə",
    phoneNumber: "Telefon nömrəsi",
    email: "E-Poçt",
    city: "Şəhər",
    rayon: "Rayon",
    address: "Ünvan",
    creationDate: "Yaradılma tarixi",
    edit: "Düzəliş et",
    subcategory: "Alt kateqoriya",
    location: "Xəritədə yeri",
    cancel: "Ləğv et",
    save: "Yadda saxla",
    successMessage: "Zal məlumatları uğurla yeniləndi!",
    pleaseEnterRoomName: "Zəhmət olmasa otaq adını daxil edin",
    coverUpdated: "Üz qabığı şəkli uğurla yeniləndi!",
    roomAdded: "Otaq şəkli uğurla əlavə edildi!",
    roomDeleted: "Otaq uğurla silindi!",
  },
  EN: {
    basicInfo: "Basic info",
    loading: "Loading...",
    dataNotFound: "Data not found",
    gymInfo: "Gym Information",
    category: "Category",
    select: "Select",
    notSpecified: "Not specified",
    gymName: "Gym Name",
    about: "About",
    gymPhotos: "Gym Photos",
    coverPhoto: "Cover Photo",
    uploadCover: "Upload cover",
    otherPhotos: "Other photos",
    noImage: "No image",
    namePlaceholder: "Name (e.g. SPA)",
    contact: "Contact",
    phoneNumber: "Phone number",
    email: "Email",
    city: "City",
    rayon: "District",
    address: "Address",
    creationDate: "Creation date",
    edit: "Edit",
    subcategory: "Subcategory",
    location: "Location",
    cancel: "Cancel",
    save: "Save",
    successMessage: "Gym information updated successfully!",
    pleaseEnterRoomName: "Please enter a room name",
    coverUpdated: "Cover photo updated successfully!",
    roomAdded: "Room photo added successfully!",
    roomDeleted: "Room deleted successfully!",
  },
  RU: {
    basicInfo: "Основная информация",
    loading: "Загрузка...",
    dataNotFound: "Данные не найдены",
    gymInfo: "Информация о зале",
    category: "Категория",
    select: "Выберите",
    notSpecified: "Не указано",
    gymName: "Название зала",
    about: "О зале",
    gymPhotos: "Фотографии зала",
    coverPhoto: "Обложка",
    uploadCover: "Загрузить обложку",
    otherPhotos: "Другие фотографии",
    noImage: "Нет изображения",
    namePlaceholder: "Название (напр. SPA)",
    contact: "Контакты",
    phoneNumber: "Номер телефона",
    email: "Email",
    city: "Город",
    rayon: "Район",
    address: "Адрес",
    creationDate: "Дата создания",
    edit: "Редактировать",
    subcategory: "Подкатегория",
    location: "На карте",
    cancel: "Отмена",
    save: "Сохранить",
    successMessage: "Информация о зале успешно обновлена!",
    pleaseEnterRoomName: "Пожалуйста, введите название комнаты",
    coverUpdated: "Фото обложки успешно обновлено!",
    roomAdded: "Фото комнаты успешно добавлено!",
    roomDeleted: "Комната успешно удалена!",
  },
};

const INPUT = "h-10 w-full rounded-lg border border-[#e2e8f0] bg-white px-3 text-sm text-[#0f172a] outline-none transition-colors focus:border-[#00B4CC]";
const TEXTAREA = "w-full resize-y rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-sm leading-6 text-[#0f172a] outline-none transition-colors focus:border-[#00B4CC]";

/** Phone per category: from the category descriptions, else the gym phone for every category. */
function phonesOf(gym: { descriptions?: { categoryId: number; phone?: string }[]; phone?: string; mainCategories?: { id: number }[]; subCategories?: { id: number }[]; categories?: { id: number }[] }) {
  const phones: Record<number, string> = {};
  if (gym.descriptions?.length) gym.descriptions.forEach((d) => { phones[d.categoryId] = d.phone || ""; });
  else [...(gym.mainCategories || []), ...(gym.subCategories || []), ...(gym.categories || [])].forEach((c) => { phones[c.id] = gym.phone || ""; });
  return phones;
}

function FormSection({ title, aside, children, index = 0 }: { title: string; aside?: React.ReactNode; children: React.ReactNode; index?: number }) {
  return (
    <section
      style={{ animationDelay: `${index * 70}ms` }}
      className="relative flex w-full flex-col gap-4 border-t border-[#f1f5f9] pt-5 has-[[data-dropdown-open]]:z-30 first-of-type:border-t-0 first-of-type:pt-0 animate-in fade-in slide-in-from-bottom-2 fill-mode-both duration-300 ease-out motion-reduce:animate-none"
    >
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-[15px] font-semibold text-[#0f172a]">{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex w-full min-w-0 flex-col gap-1.5">
      <span className="text-[13px] text-[#64748b]">{label}</span>
      {children}
    </div>
  );
}

function SelectBox(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="relative w-full">
      <select {...props} className={cn(INPUT, "cursor-pointer appearance-none pr-9")} />
      <ChevronDown size={16} className="pointer-events-none absolute right-3 top-3 text-[#64748b]" />
    </div>
  );
}

function Segmented({ options, value, onChange }: { options: { value: string; label: string }[]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="inline-flex w-fit max-w-full flex-wrap gap-0.5 rounded-[4px] bg-[#eef3f6] p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={cn(
            "h-8 cursor-pointer rounded-[4px] px-3 text-xs font-semibold transition-colors duration-200",
            o.value === value ? "bg-white text-[#14234b] shadow-[0_1px_2px_rgba(20,35,75,0.12)]" : "text-[#476c8c] hover:text-[#14234b]",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function CategoryMultiSelect({
  refEl, open, onToggle, options, all, selected, onPick, placeholder, emptyText,
}: {
  refEl: React.RefObject<HTMLDivElement | null>;
  open: boolean;
  onToggle: () => void;
  options: { id: number; name: string }[];
  all: { id: number; name: string }[];
  selected: number[];
  onPick: (id: number) => void;
  placeholder: string;
  emptyText: string;
}) {
  const chosen = all.filter((c) => selected.includes(c.id));
  return (
    <div ref={refEl} className="relative w-full">
      <div
        role="button"
        tabIndex={0}
        onClick={onToggle}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onToggle(); } }}
        className={cn(INPUT, "flex h-auto min-h-10 cursor-pointer items-center gap-2 py-1.5 pr-9", open && "border-[#00B4CC]")}
      >
        {chosen.length === 0 ? (
          <span className="text-[#94a3b8]">{placeholder}</span>
        ) : (
          <span className="flex flex-wrap gap-1.5">
            {chosen.map((c) => (
              <span key={c.id} className="inline-flex h-6 items-center gap-1 rounded-md bg-[#f1f5f9] pl-2 pr-1 text-xs font-medium text-[#0f172a]">
                {c.name}
                <button
                  type="button"
                  aria-label={`${c.name} sil`}
                  onClick={(e) => { e.stopPropagation(); onPick(c.id); }}
                  className="flex size-4 cursor-pointer items-center justify-center rounded text-[#64748b] hover:bg-[#e2e8f0] hover:text-[#0f172a]"
                >
                  <X size={12} />
                </button>
              </span>
            ))}
          </span>
        )}
        <ChevronDown size={16} className={cn("pointer-events-none absolute right-3 top-3 text-[#64748b] transition-transform", open && "rotate-180")} />
      </div>
      {open && (
        <div data-dropdown-open className="absolute left-0 right-0 top-full z-50 mt-1 max-h-64 overflow-y-auto rounded-lg border border-[#e2e8f0] bg-white p-1 shadow-lg">
          {options.length === 0 ? (
            <div className="px-3 py-2 text-sm text-[#94a3b8]">{emptyText}</div>
          ) : (
            options.map((c) => {
              const on = selected.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={(e) => { e.stopPropagation(); onPick(c.id); }}
                  className="flex w-full cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm text-[#0f172a] hover:bg-[#f8fafc]"
                >
                  <span className={cn("flex size-4 items-center justify-center rounded border", on ? "border-[#00B4CC] bg-[#00B4CC] text-white" : "border-[#cbd5e1]")}>
                    {on ? <Check size={12} strokeWidth={3} /> : null}
                  </span>
                  {c.name}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

export function InfoTab({ gymId }: InfoTabProps) {
  const { languages } = useLanguages();
  const primaryLang = languages.includes("AZ") ? "AZ" : languages[0] ?? "AZ";
  const [isEditing, setIsEditing] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  
  const { data: gymInfo, isLoading } = useGymDetailsAdmin(gymId);
  const { mutate: updateGymInfo, isPending } = useUpdateGymDetails();
  const { data: categoriesData } = useCategories();

  const { mutate: updateGymCover, isPending: isCoverUpdating } = useUpdateGymCover();
  const { mutate: addRoomImages, isPending: isRoomAdding } = useAddGymRoomImages();
  const { mutate: deleteGymRoom, isPending: isRoomDeleting } = useDeleteGymRoom();
  const updateRoomNameMutate = useUpdateGymRoomName();

  const [roomNames, setRoomNames] = useState<Record<number, string>>({});

  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const editRoomInputRef = useRef<HTMLInputElement | null>(null);
  const roomInputRefs = useRef<Record<number, HTMLInputElement | null>>({});

  const [emptyRoomNames, setEmptyRoomNames] = useState<Record<number, string>>({});
  const [editingRoom, setEditingRoom] = useState<{ id: number; name: string } | null>(null);
  const [actionRoomId, setActionRoomId] = useState<number | null>(null);
  const [uploadingSlotIndex, setUploadingSlotIndex] = useState<number | null>(null);
  
  const locale = useI18nStore((s) => s.locale);
  const lt = LOCAL_TRANSLATIONS[locale] || LOCAL_TRANSLATIONS.AZ;

  // --- Translation state (descriptions only; gym name is language-invariant) ---
  const [infoLangTab, setInfoLangTab] = useState<string>(primaryLang);
  const [gymCatDescs, setGymCatDescs] = useState<Record<string, Record<number, string>>>(() =>
    Object.fromEntries(languages.map((lang) => [lang, {}]))
  );
  const [initialGymCatDescs, setInitialGymCatDescs] = useState<Record<string, Record<number, string>>>(() =>
    Object.fromEntries(languages.map((lang) => [lang, {}]))
  );
  const [translationsLoaded, setTranslationsLoaded] = useState(false);

  const [isMainDropdownOpen, setIsMainDropdownOpen] = useState(false);
  const [isSubDropdownOpen, setIsSubDropdownOpen] = useState(false);
  const mainDropdownRef = useRef<HTMLDivElement>(null);
  const subDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (mainDropdownRef.current && !mainDropdownRef.current.contains(event.target as Node)) {
        setIsMainDropdownOpen(false);
      }
      if (subDropdownRef.current && !subDropdownRef.current.contains(event.target as Node)) {
        setIsSubDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const [formData, setFormData] = useState({
    mainCategoryIds: [] as number[],
    subCategoryIds: [] as number[],
    name: "",
    description: "",
    phone: "",
    email: "",
    city: "",
    rayon: "",
    address: "",
    latitude: 0,
    longitude: 0,
  });

  const [activeCategoryId, setActiveCategoryId] = useState<number | null>(null);
  const [catDescriptions, setCatDescriptions] = useState<Record<number, string>>({});
  // Phone per category (was the separate Əlaqə tab); saved with the rest of the gym details.
  const [catPhones, setCatPhones] = useState<Record<number, string>>({});

  const allCategories = useMemo(() => {
    if (!categoriesData?.items) return [];
    const selectedMain = categoriesData.items.filter(c => formData.mainCategoryIds.includes(c.id));
    const selectedSub = categoriesData.items.filter(c => formData.subCategoryIds.includes(c.id));
    return [...selectedMain, ...selectedSub];
  }, [categoriesData, formData.mainCategoryIds, formData.subCategoryIds]);

  const { suggestions, setSuggestions, isSearching, search } = useGeocodeSearch();
  const [activeSearchField, setActiveSearchField] = useState<"city" | "address" | null>(null);

  // Local inputs state for coordinates
  const [isUpdatingFromCoords, setIsUpdatingFromCoords] = useState(false);

  // 1. Koordinat dəyişdikcə ünvanı gətirən query
  const { data: revAddressData, isFetching: isAddressFetching } = useGetAddressByCoords(
    formData.latitude,
    formData.longitude,
    isEditing && isUpdatingFromCoords
  );

  const debouncedSearch = (query: string, field: "city" | "address") => {
    setActiveSearchField(field);
    search(query);
  };

  const handleSelectSuggestion = (s: any) => {
    const lat = typeof s.latitude === "number" ? s.latitude : parseFloat(s.lat || 0);
    const lng = typeof s.longitude === "number" ? s.longitude : parseFloat(s.lon || 0);
    const suggestedText = s.addressText || s.display_name || "";
    
    // Extract custom typed numbers/house indicators missing from the map result
    const matchNumber = formData.address.match(/\b\d+(?:\/[a-zA-Z0-9]+|-[a-zA-Z0-9]+|[a-zA-Z])?\b/);
    let finalAddress = suggestedText;
    
    if (matchNumber && !suggestedText.includes(matchNumber[0])) {
      const parts = suggestedText.split(',');
      parts[0] = `${parts[0].trim()} ${matchNumber[0]}`;
      finalAddress = parts.join(', ');
    }

    setIsUpdatingFromCoords(false);
    setFormData(prev => ({
      ...prev,
      latitude: lat,
      longitude: lng,
      city: s.city || prev.city,
      rayon: isBakiCity(s.city || prev.city) ? (s.rayon || "") : "",
      address: finalAddress,
    }));
    setSuggestions([]);
  };

  const initialDataStr = gymInfo ? JSON.stringify({
    mainCategoryIds: gymInfo.mainCategories?.map((c: any) => c.id) || (gymInfo.category ? [gymInfo.category.id] : []),
    subCategoryIds: gymInfo.subCategories?.map((c: any) => c.id) || (gymInfo.subCategory ? [gymInfo.subCategory.id] : []),
    name: gymInfo.name || "",
    description: gymInfo.description || "",
    phone: gymInfo.phone || "",
    email: gymInfo.email || "",
    city: gymInfo.city || "",
    rayon: gymInfo.rayon || "",
    address: gymInfo.address || "",
    latitude: gymInfo.latitude || 0,
    longitude: gymInfo.longitude || 0,
  }) : "";

  const initialDescsStr = gymInfo ? JSON.stringify(
    (() => {
      const descs: Record<number, string> = {};
      const allCats = [
        ...(gymInfo.mainCategories || []),
        ...(gymInfo.subCategories || []),
        ...(gymInfo.categories || [])
      ];
      if (gymInfo.descriptions && gymInfo.descriptions.length > 0) {
        gymInfo.descriptions.forEach((d: any) => {
          descs[d.categoryId] = d.description || "";
        });
      } else {
        allCats.forEach((c: any) => {
          descs[c.id] = gymInfo.description || "";
        });
      }
      return descs;
    })()
  ) : "";

  const initialPhonesStr = gymInfo ? JSON.stringify(phonesOf(gymInfo)) : "";

  const hasRoomNameChanges = isEditing && gymInfo?.rooms?.some(
    room => roomNames[room.id] !== undefined && roomNames[room.id] !== room.name
  );

  const hasChanges = isEditing && (
    JSON.stringify(formData) !== initialDataStr || 
    hasRoomNameChanges || 
    JSON.stringify(catDescriptions) !== initialDescsStr ||
    JSON.stringify(catPhones) !== initialPhonesStr ||
    JSON.stringify(gymCatDescs) !== JSON.stringify(initialGymCatDescs)
  );

  useEffect(() => {
    if (gymInfo) {
      setFormData({
        mainCategoryIds: gymInfo.mainCategories?.map((c: any) => c.id) || (gymInfo.category ? [gymInfo.category.id] : []),
        subCategoryIds: gymInfo.subCategories?.map((c: any) => c.id) || (gymInfo.subCategory ? [gymInfo.subCategory.id] : []),
        name: gymInfo.name || "",
        description: gymInfo.description || "",
        phone: gymInfo.phone || "",
        email: gymInfo.email || "",
        city: gymInfo.city || "",
        rayon: gymInfo.rayon || "",
        address: gymInfo.address || "",
        latitude: gymInfo.latitude || 0,
        longitude: gymInfo.longitude || 0,
      });
      setIsUpdatingFromCoords(false);

      // Sync category-specific descriptions
      const descs: Record<number, string> = {};
      const allCats = [
        ...(gymInfo.mainCategories || []),
        ...(gymInfo.subCategories || []),
        ...(gymInfo.categories || [])
      ];
      if (gymInfo.descriptions && gymInfo.descriptions.length > 0) {
        gymInfo.descriptions.forEach((d: any) => {
          descs[d.categoryId] = d.description || "";
        });
      } else {
        allCats.forEach((c: any) => {
          descs[c.id] = gymInfo.description || "";
        });
      }
      setCatDescriptions(descs);
      setCatPhones(phonesOf(gymInfo));

      if (allCats.length > 0 && activeCategoryId === null) {
        setActiveCategoryId(allCats[0].id);
      }

      if (gymInfo.rooms) {
        const names: Record<number, string> = {};
        gymInfo.rooms.forEach(r => {
          names[r.id] = r.name || "";
        });
        setRoomNames(names);
      }

      // Sync AZ category descriptions
      const azDescs: Record<number, string> = {};
      const syncCats = [
        ...(gymInfo.mainCategories || []),
        ...(gymInfo.subCategories || []),
        ...(gymInfo.categories || [])
      ];
      if (gymInfo.descriptions && gymInfo.descriptions.length > 0) {
        gymInfo.descriptions.forEach((d: any) => { azDescs[d.categoryId] = d.description || ""; });
      } else {
        syncCats.forEach((c: any) => { azDescs[c.id] = gymInfo.description || ""; });
      }
      setGymCatDescs((prev) => ({ ...Object.fromEntries(languages.map((lang) => [lang, {}])), ...prev, [primaryLang]: azDescs }));
    }
  }, [gymInfo, languages, primaryLang]);

  // Fetch translations when entering edit mode
  useEffect(() => {
    if (isEditing && gymId && !translationsLoaded) {
      const fetchTranslations = async () => {
        try {
          // Gym name is language-invariant (same AZ/EN/RU). Only descriptions are translated.
          const descRes = await apiGet<any[]>('/admin/translations', {
            params: { entityType: 'GYM', entityId: String(gymId) }
          });
          const descList = Array.isArray(descRes) ? descRes : (descRes as any)?.data || [];
          const newDescs: Record<string, Record<number, string>> = { ...gymCatDescs };
          descList.forEach((item: any) => {
            if (item.languageCode && item.fieldName) {
              const lang = item.languageCode.toUpperCase();
              if (lang === primaryLang) return;
              if (!languages.includes(lang)) return;
              if (item.fieldName === 'name') return;
              if (!newDescs[lang]) newDescs[lang] = {};
              if (item.fieldName === 'description') {
                // General description (used as fallback)
              } else if (item.fieldName.startsWith('description_')) {
                const catId = parseInt(item.fieldName.replace('description_', ''), 10);
                if (!isNaN(catId)) {
                  newDescs[lang][catId] = item.fieldValue || '';
                }
              }
            }
          });
          setGymCatDescs(newDescs);
          setInitialGymCatDescs(JSON.parse(JSON.stringify(newDescs)));
          setTranslationsLoaded(true);
        } catch (e) {
          console.error('Failed to fetch gym translations:', e);
        }
      };
      fetchTranslations();
    }
    if (!isEditing) {
      setTranslationsLoaded(false);
      setInfoLangTab(primaryLang);
      setInitialGymCatDescs(Object.fromEntries(languages.map((lang) => [lang, {}])));
    }
  }, [isEditing, gymId, translationsLoaded, languages, primaryLang]);

  useEffect(() => {
    if (allCategories.length > 0) {
      if (activeCategoryId === null || !allCategories.some(c => c.id === activeCategoryId)) {
        setActiveCategoryId(allCategories[0].id);
      }
    } else {
      setActiveCategoryId(null);
    }
  }, [allCategories, activeCategoryId]);

  // Sync reverse geocoding result to address field
  useEffect(() => {
    if (isEditing && isUpdatingFromCoords && !isAddressFetching && (revAddressData?.addressText || revAddressData?.city)) {
      const latDiff = Math.abs((revAddressData.latitude || 0) - formData.latitude);
      const lngDiff = Math.abs((revAddressData.longitude || 0) - formData.longitude);
      if (latDiff < 0.0001 && lngDiff < 0.0001) {
        setFormData(prev => ({
          ...prev,
          city: revAddressData.city || prev.city,
          rayon: isBakiCity(revAddressData.city || prev.city) ? (revAddressData.rayon || "") : "",
          address: revAddressData.addressText || prev.address,
        }));
        setIsUpdatingFromCoords(false);
      }
    }
  }, [revAddressData, isAddressFetching, isEditing, isUpdatingFromCoords, formData.latitude, formData.longitude]);

  const handleCoverClick = () => {
    if (isEditing && coverInputRef.current) {
      coverInputRef.current.click();
    }
  };

  const handleCoverFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && gymId) {
      updateGymCover({ id: Number(gymId), file }, {
        onSuccess: () => {
          toast.success(lt.coverUpdated);
        },
        onError: (err: any) => {
          toast.error(err?.message || "Error uploading cover photo");
        }
      });
    }
  };

  const handleEmptySlotClick = (index: number) => {
    const name = emptyRoomNames[index]?.trim();
    if (!name) {
      toast.error(lt.pleaseEnterRoomName);
      return;
    }
    if (roomInputRefs.current[index]) {
      roomInputRefs.current[index]?.click();
    }
  };

  const handleEmptySlotFileChange = (e: React.ChangeEvent<HTMLInputElement>, index: number) => {
    const file = e.target.files?.[0];
    const name = emptyRoomNames[index]?.trim();
    if (file && name && gymId) {
      setUploadingSlotIndex(index);
      addRoomImages({ id: Number(gymId), roomNames: [name], files: [file] }, {
        onSuccess: () => {
          toast.success(lt.roomAdded);
          setEmptyRoomNames(prev => ({ ...prev, [index]: "" }));
          setUploadingSlotIndex(null);
        },
        onError: (err: any) => {
          toast.error(err?.message || "Error uploading room photo");
          setUploadingSlotIndex(null);
        }
      });
    }
  };

  const handleEditRoomClick = (room: any) => {
    setEditingRoom({ id: room.id, name: room.name });
    if (editRoomInputRef.current) {
      editRoomInputRef.current.click();
    }
  };

  const handleEditRoomFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && editingRoom && gymId) {
      const roomToReplace = { ...editingRoom };
      setActionRoomId(roomToReplace.id);
      deleteGymRoom({ id: Number(gymId), roomId: roomToReplace.id }, {
        onSuccess: () => {
          addRoomImages({ id: Number(gymId), roomNames: [roomToReplace.name], files: [file] }, {
            onSuccess: () => {
              toast.success(lt.roomAdded);
              setActionRoomId(null);
              setEditingRoom(null);
            },
            onError: (err: any) => {
              toast.error(err?.message || "Error uploading new photo");
              setActionRoomId(null);
              setEditingRoom(null);
            }
          });
        },
        onError: (err: any) => {
          toast.error(err?.message || "Error removing old photo");
          setActionRoomId(null);
          setEditingRoom(null);
        }
      });
    }
  };

  const handleDeleteRoomClick = (roomId: number) => {
    if (gymId) {
      setActionRoomId(roomId);
      deleteGymRoom({ id: Number(gymId), roomId }, {
        onSuccess: () => {
          toast.success(lt.roomDeleted);
          setActionRoomId(null);
        },
        onError: (err: any) => {
          toast.error(err?.message || "Error deleting room");
          setActionRoomId(null);
        }
      });
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const selectMainCategory = (id: number) => {
    setFormData(prev => {
      const exists = prev.mainCategoryIds.includes(id);
      const newMain = exists
        ? prev.mainCategoryIds.filter(x => x !== id)
        : [...prev.mainCategoryIds, id];
      const newSub = prev.subCategoryIds.filter(x => !newMain.includes(x));
      return {
        ...prev,
        mainCategoryIds: newMain,
        subCategoryIds: newSub
      };
    });
  };

  const selectSubCategory = (id: number) => {
    setFormData(prev => {
      const exists = prev.subCategoryIds.includes(id);
      const newSub = exists
        ? prev.subCategoryIds.filter(x => x !== id)
        : [...prev.subCategoryIds, id];
      const newMain = prev.mainCategoryIds.filter(x => !newSub.includes(x));
      return {
        ...prev,
        mainCategoryIds: newMain,
        subCategoryIds: newSub
      };
    });
  };

  const saveGymTranslations = async () => {
    if (!gymId) return;
    const payload: any[] = [];
    // Gym name is not translated — one value on the gym entity for all languages.
    for (const lang of languages.filter((l) => l !== primaryLang)) {
      const descs = gymCatDescs[lang] || {};
      for (const [catId, val] of Object.entries(descs)) {
        if (val && (val as string).trim()) {
          payload.push({
            entityType: "GYM",
            entityId: String(gymId),
            fieldName: `description_${catId}`,
            languageCode: lang,
            fieldValue: (val as string).trim(),
          });
        }
      }
    }
    if (payload.length > 0) {
      try {
        await apiPost("/admin/translations/bulk", payload);
      } catch (e) {
        console.error("Failed to save gym translations:", e);
      }
    }
  };

  const handleSave = async () => {
    if (!gymId || !gymInfo) return;
    const info = gymInfo;

    try {
      if (info.rooms) {
        const renamePromises = info.rooms
          .filter(room => roomNames[room.id] !== undefined && roomNames[room.id] !== room.name)
          .map(room => {
            return updateRoomNameMutate.mutateAsync({
              id: Number(gymId),
              roomId: room.id,
              name: roomNames[room.id].trim()
            });
          });
        
        if (renamePromises.length > 0) {
          await Promise.all(renamePromises);
        }
      }

      const infoHasChanges = JSON.stringify(formData) !== initialDataStr || JSON.stringify(catDescriptions) !== initialDescsStr || JSON.stringify(catPhones) !== initialPhonesStr;
      if (infoHasChanges) {
        updateGymInfo({
          id: Number(gymId),
          payload: {
            mainCategoryDetails: formData.mainCategoryIds.map((id: number) => {
              const existingDesc = info.descriptions?.find((d: any) => d.categoryId === id);
              return {
                categoryId: id,
                phone: catPhones[id] ?? existingDesc?.phone ?? info.phone ?? '',
                description: catDescriptions[id] || '',
                coverImageUrl: existingDesc?.coverImageUrl || ''
              };
            }),
            subCategoryDetails: formData.subCategoryIds.map((id: number) => {
              const existingDesc = info.descriptions?.find((d: any) => d.categoryId === id);
              return {
                categoryId: id,
                phone: catPhones[id] ?? existingDesc?.phone ?? info.phone ?? '',
                description: catDescriptions[id] || '',
                coverImageUrl: existingDesc?.coverImageUrl || ''
              };
            }),
            name: formData.name,
            description: allCategories.length > 0 ? (catDescriptions[allCategories[0].id] || '') : formData.description,
            phone: Object.values(catPhones).find((v) => v?.trim()) || formData.phone,
            email: formData.email.trim() === "" ? null : formData.email.trim(),
            city: formData.city,
            rayon: isBakiCity(formData.city) ? formData.rayon : "",
            address: formData.address,
            latitude: Number(formData.latitude),
            longitude: Number(formData.longitude),
            altitude: (info as any).altitude || null
          }
        }, {
          onSuccess: async () => {
            // Save translations for gym name and category descriptions
            await saveGymTranslations();
            setIsEditing(false);
            setShowSuccessModal(true);
          }
        });
      } else {
        // Even if no AZ data changed, translations may have changed
        await saveGymTranslations();
        setIsEditing(false);
        setShowSuccessModal(true);
      }
    } catch (err: any) {
      toast.error(err?.message || "Otaq adlarının yenilənməsində xəta baş verdi");
    }
  };

  if (isLoading) return <div className="p-8 text-center text-muted-foreground">{lt.loading}</div>;
  if (!gymInfo) return <div className="p-8 text-center text-muted-foreground">{lt.dataNotFound}</div>;

  return (
    <div className="w-full rounded-[12px] bg-white border border-[#ececed] flex flex-col items-start p-4 sm:p-5 gap-6 text-left text-sm text-foreground font-sans">
      
      {/* The tab already names the page: only the creation date and the edit control sit on top. */}
      <div className="self-stretch flex flex-wrap items-center justify-end gap-3">
        {!isEditing ? (
          <button type="button" onClick={() => setIsEditing(true)} className="fn-control">
            <Pencil size={14} />
            <span>{lt.edit}</span>
          </button>
        ) : null}
      </div>

      {isEditing ? (<>
      <FormSection title={lt.basicInfo}>
        <Field label={lt.gymName}>
          <input type="text" name="name" value={formData.name} onChange={handleChange} className={INPUT} />
        </Field>
        <div className="grid w-full gap-4 md:grid-cols-2">
          <Field label={lt.category}>
            <CategoryMultiSelect
              refEl={mainDropdownRef}
              open={isMainDropdownOpen}
              onToggle={() => { setIsMainDropdownOpen(!isMainDropdownOpen); setIsSubDropdownOpen(false); }}
              options={(categoriesData?.items ?? []).filter((c) => !formData.subCategoryIds.includes(c.id))}
              all={categoriesData?.items ?? []}
              selected={formData.mainCategoryIds}
              onPick={selectMainCategory}
              placeholder={lt.select}
              emptyText={lt.notSpecified}
            />
          </Field>
          <Field label={lt.subcategory}>
            <CategoryMultiSelect
              refEl={subDropdownRef}
              open={isSubDropdownOpen}
              onToggle={() => { setIsSubDropdownOpen(!isSubDropdownOpen); setIsMainDropdownOpen(false); }}
              options={(categoriesData?.items ?? []).filter((c) => !formData.mainCategoryIds.includes(c.id))}
              all={categoriesData?.items ?? []}
              selected={formData.subCategoryIds}
              onPick={selectSubCategory}
              placeholder={lt.select}
              emptyText={lt.notSpecified}
            />
          </Field>
        </div>
      </FormSection>

      <FormSection
        index={1}
        title={lt.about}
        aside={<LangSwitch languages={languages} value={infoLangTab} onChange={setInfoLangTab} />}
      >
        {allCategories.length > 1 ? (
          <Segmented
            options={allCategories.map((c) => ({ value: String(c.id), label: c.name }))}
            value={String(activeCategoryId)}
            onChange={(v) => setActiveCategoryId(Number(v))}
          />
        ) : null}
        {activeCategoryId !== null ? (
          <textarea
            name="description"
            rows={4}
            value={infoLangTab === primaryLang ? (catDescriptions[activeCategoryId] || "") : (gymCatDescs[infoLangTab]?.[activeCategoryId] || "")}
            onChange={(e) => {
              if (infoLangTab === primaryLang) {
                setCatDescriptions(prev => ({ ...prev, [activeCategoryId!]: e.target.value }));
              } else {
                setGymCatDescs(prev => ({ ...prev, [infoLangTab]: { ...prev[infoLangTab], [activeCategoryId!]: e.target.value } }));
              }
            }}
            placeholder={`${allCategories.find(c => c.id === activeCategoryId)?.name ?? ""} (${infoLangTab})`}
            className={TEXTAREA}
          />
        ) : (
          <textarea name="description" rows={4} value={formData.description} onChange={handleChange} className={TEXTAREA} />
        )}
      </FormSection>

      <FormSection title={lt.address} index={2}>
        <div className={cn("grid w-full gap-4", isBakiCity(formData.city) ? "md:grid-cols-3" : "md:grid-cols-2")}>
          <Field label={lt.city}>
            <SelectBox
              name="city"
              value={formData.city || ""}
              onChange={(e) => {
                handleChange(e);
                if (!isBakiCity(e.target.value)) setFormData(prev => ({ ...prev, city: e.target.value, rayon: "" }));
              }}
            >
              <option value="">{lt.city}</option>
              {formData.city && !AZ_CITIES.includes(formData.city as (typeof AZ_CITIES)[number]) ? <option value={formData.city}>{formData.city}</option> : null}
              {AZ_CITIES.map((city) => <option key={city} value={city}>{city}</option>)}
            </SelectBox>
          </Field>
          {isBakiCity(formData.city) ? (
            <Field label={lt.rayon}>
              <SelectBox name="rayon" value={formData.rayon} onChange={handleChange}>
                <option value="">{lt.rayon}</option>
                {formData.rayon && !(BAKI_RAYONS as readonly string[]).includes(formData.rayon) ? <option value={formData.rayon}>{formData.rayon}</option> : null}
                {BAKI_RAYONS.map((r) => <option key={r} value={r}>{r}</option>)}
              </SelectBox>
            </Field>
          ) : null}
          <Field label={lt.address}>
            <div className="relative w-full">
              <input
                type="text"
                name="address"
                value={formData.address}
                onChange={(e) => { handleChange(e); debouncedSearch(e.target.value, "address"); }}
                className={cn(INPUT, "pr-9")}
                autoComplete="off"
              />
              {isSearching && activeSearchField === "address" && <Loader2 size={16} className="absolute right-3 top-3 animate-spin text-[#00B4CC]" />}
              {suggestions.length > 0 && activeSearchField === "address" && (
                <div className="absolute left-0 right-0 top-full z-[1000] mt-1 overflow-hidden rounded-lg border border-[#e2e8f0] bg-white shadow-lg">
                  {suggestions.map((sg, i) => {
                    const text = sg.addressText || sg.display_name || "";
                    return (
                      <button key={i} type="button" onClick={() => handleSelectSuggestion(sg)}
                        className="flex w-full flex-col gap-0.5 border-b border-[#f1f5f9] px-3 py-2 text-left text-sm last:border-0 hover:bg-[#f8fafc]">
                        <span className="text-[#0f172a]">{text.split(",")[0] || text}</span>
                        <span className="truncate text-xs text-[#94a3b8]">{text}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </Field>
        </div>
        <div className="w-full overflow-hidden rounded-lg border border-[#e2e8f0]">
          <LocationPickerMap
            lat={formData.latitude}
            lng={formData.longitude}
            height="320px"
            onLocationSelect={(lat, lng) => {
              setFormData(prev => ({ ...prev, latitude: lat, longitude: lng }));
              setIsUpdatingFromCoords(true);
            }}
          />
        </div>
      </FormSection>
      <FormSection title={lt.contact} index={3}>
        <div className="grid w-full gap-4 md:grid-cols-2">
          <Field label={lt.email}>
            <input type="email" name="email" value={formData.email} onChange={handleChange} placeholder="info@example.com" className={INPUT} />
          </Field>
          {allCategories.map((c) => (
            <Field key={c.id} label={allCategories.length > 1 ? `${lt.phoneNumber} · ${c.name}` : lt.phoneNumber}>
              <PhoneInput
                className="h-10"
                aria-label={`${lt.phoneNumber} ${c.name}`}
                value={catPhones[c.id] || ""}
                onChange={(v) => setCatPhones((prev) => ({ ...prev, [c.id]: v }))}
              />
            </Field>
          ))}
        </div>
      </FormSection>
      </>) : (
        <InfoView
          lt={lt}
          name={gymInfo.name}
          mainCategories={gymInfo.mainCategories?.length ? gymInfo.mainCategories : gymInfo.category ? [gymInfo.category] : []}
          subCategories={gymInfo.subCategories?.length ? gymInfo.subCategories : gymInfo.subCategory ? [gymInfo.subCategory] : []}
          descriptions={allCategories.map((c) => ({ id: c.id, name: c.name, text: catDescriptions[c.id] || "" }))}
          fallbackDescription={gymInfo.description || ""}
          address={[gymInfo.city, gymInfo.rayon, gymInfo.address].filter(Boolean).join(", ")}
          latitude={gymInfo.latitude}
          longitude={gymInfo.longitude}
          phones={allCategories.map((c) => ({ id: c.id, name: c.name, phone: catPhones[c.id] || "" }))}
          email={gymInfo.email || ""}
          createdAt={gymInfo.createdAt || ""}
        />
      )}

      {/* Action Buttons */}
      {isEditing && (
        <div style={{ animationDelay: "200ms" }} className="self-stretch animate-in fade-in slide-in-from-bottom-2 fill-mode-both duration-300 ease-out motion-reduce:animate-none">
          <StepFooter
            resetLabel={lt.cancel}
            nextLabel={lt.save}
            onReset={() => {
                setIsEditing(false);
                if (gymInfo) {
                  setFormData({
                    mainCategoryIds: gymInfo.mainCategories?.map((c: any) => c.id) || (gymInfo.category ? [gymInfo.category.id] : []),
                    subCategoryIds: gymInfo.subCategories?.map((c: any) => c.id) || (gymInfo.subCategory ? [gymInfo.subCategory.id] : []),
                    name: gymInfo.name || "",
                    description: gymInfo.description || "",
                    phone: gymInfo.phone || "",
                    email: gymInfo.email || "",
                    city: gymInfo.city || "",
                    rayon: gymInfo.rayon || "",
                    address: gymInfo.address || "",
                    latitude: gymInfo.latitude || 0,
                    longitude: gymInfo.longitude || 0,
                  });
                  if (gymInfo.rooms) {
                    const names: Record<number, string> = {};
                    gymInfo.rooms.forEach(r => {
                      names[r.id] = r.name || "";
                    });
                    setRoomNames(names);
                  }
                }
              }}
            onNext={handleSave}
            busy={isPending}
            idle={!hasChanges}
          />
        </div>
      )}

      <SuccessAnimationModal
        isOpen={showSuccessModal}
        onClose={() => setShowSuccessModal(false)}
        message={lt.successMessage}
      />
    </div>
  );
}

type NamedCategory = { id: number; name: string };

function InfoView({
  lt,
  name,
  mainCategories,
  subCategories,
  descriptions,
  fallbackDescription,
  address,
  latitude,
  longitude, phones, email, createdAt
}: {
  lt: Record<string, string>;
  name?: string;
  mainCategories: NamedCategory[];
  subCategories: NamedCategory[];
  descriptions: { id: number; name: string; text: string }[];
  fallbackDescription: string;
  address: string;
  latitude?: number;
  longitude?: number;
  phones: { id: number; name: string; phone: string }[];
  email: string;
  createdAt: string;
}) {
  const empty = <span className="text-[#94a3b8]">{lt.notSpecified}</span>;
  const filled = phones.filter((p) => p.phone.trim());
  const samePhone = filled.length > 0 && filled.every((p) => p.phone === filled[0].phone);
  const phoneView = !filled.length ? empty : samePhone ? filled[0].phone : (
    <span className="flex flex-col gap-1">
      {filled.map((p) => (
        <span key={p.id}><span className="text-[#64748b]">{p.name}:</span> {p.phone}</span>
      ))}
    </span>
  );
  const chips = (cats: NamedCategory[]) =>
    cats.length ? (
      <span className="flex flex-wrap gap-1.5">
        {cats.map((c) => (
          <span key={c.id} className="rounded-md bg-[#f1f5f9] px-2 py-0.5 text-[13px] text-[#334155]">{c.name}</span>
        ))}
      </span>
    ) : empty;
  const written = descriptions.filter((d) => d.text.trim());
  const about = written.length > 1 ? (
    <span className="flex flex-col gap-3">
      {written.map((d) => (
        <span key={d.id} className="flex flex-col gap-0.5">
          <span className="text-[12px] font-medium text-[#64748b]">{d.name}</span>
          <span className="whitespace-pre-line">{d.text}</span>
        </span>
      ))}
    </span>
  ) : (written[0]?.text || fallbackDescription) ? (
    <span className="whitespace-pre-line">{written[0]?.text || fallbackDescription}</span>
  ) : empty;
  const hasPoint = Boolean(latitude && longitude);

  const rows: [string, React.ReactNode][] = [
    [lt.gymName, name || empty],
    [lt.category, chips(mainCategories)],
    [lt.subcategory, chips(subCategories)],
    [lt.about, about],
    [lt.address, address || empty],
    [lt.phoneNumber, phoneView],
    [lt.email, email || empty],
    [lt.creationDate, createdAt || empty],
  ];

  return (
    <div className="self-stretch flex flex-col gap-5">
      <dl className="divide-y divide-[#f1f5f9]">
        {rows.map(([label, value]) => (
          <div key={label} className="grid grid-cols-1 gap-1 py-3 first:pt-0 sm:grid-cols-[200px_1fr] sm:gap-6">
            <dt className="text-[13px] text-[#64748b]">{label}</dt>
            <dd className="text-sm leading-6 text-[#0f172a]">{value}</dd>
          </div>
        ))}
      </dl>
      {hasPoint ? (
        <div className="flex flex-col gap-2">
          <span className="text-[13px] text-[#64748b]">{lt.location}</span>
          <div className="overflow-hidden rounded-lg border border-[#ececed]">
            <LocationPickerMap lat={latitude!} lng={longitude!} height="240px" disabled onLocationSelect={() => {}} />
          </div>
        </div>
      ) : null}
    </div>
  );
}
