"use client";

import { useState, useMemo, useEffect } from "react";
import { Plus, Check, Loader2, Trash2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useGymStore } from "@/lib/store/gym-store";
import { useSupportedServices, useValidateGymStep6V3, useCategories } from "@/lib/query/gym-query";
import { useSubscriptionPackages } from "@/lib/query/use-subscription-packages";
import {
  GymCreateStep6RequestV3,
  LocalizedServiceNameRequest,
} from "@/lib/types/gym";
import {
  localeKey,
  localizedName,
  normalizeCustomServices,
  type CustomServiceTranslationMap,
} from "@/lib/gyms/multilingual";
import { toast } from "sonner";
import { CHOICE, CHOICE_ON, FIELD, PRIMARY_BUTTON, SECONDARY_BUTTON, Section, StepFooter, StepHeader } from "./wizard-ui";
import { PLAN_ORDER, PlanBadge, SERVICE_ICONS, ServiceIcon, isCustomIcon, planTier, serviceIcon } from "@/components/subscriptions/plan-face";
import { IconPicker } from "@/components/subscriptions/icon-picker";
import { iconToPngFile } from "@/lib/icon-to-file";
import { Switch } from "@/components/ui/switch";
import { SWITCH_CLASS } from "@/components/ui/status-switch";

const gradientsMap: Record<string, string> = {
  Bronze: "linear-gradient(111.92deg, rgba(216, 166, 115, 0.4), #b97a3c 99.99%)",
  Silver: "linear-gradient(106.25deg, rgba(229, 232, 236, 0.4), #9baac7)",
  Gold: "linear-gradient(104.88deg, rgba(231, 183, 95, 0.4), #f8d57e)",
  Platinum: "linear-gradient(99.99deg, #313131, #515254 40.45%, #5b5b5d 55.32%, #565857)",
};

const getImageUrl = (urlOrFsId: string | undefined | null) => {
  if (!urlOrFsId) return "";
  if (urlOrFsId.startsWith("http") || urlOrFsId.startsWith("blob:") || urlOrFsId.startsWith("/")) return urlOrFsId;
  return `/api/v1/media/stream/${urlOrFsId}`;
};

export function StepPlans({ onNext }: { onNext: () => void }) {
  const { step6Data, setStep6Data, step1Data } = useGymStore();
  const { data: allPackageNames, isLoading: packagesLoading } = useSubscriptionPackages();
  const { data: categoriesData } = useCategories();

  const selectedCategoryIds = useMemo(() => {
    return [
      ...(step1Data?.mainCategoryDetails || []).map(d => d.categoryId),
      ...(step1Data?.subCategoryDetails || []).map(d => d.categoryId)
    ];
  }, [step1Data]);
  const [activeCategoryId, setActiveCategoryId] = useState<number | null>(null);

  const PACKAGES = useMemo(() => allPackageNames?.map(p => p.name) || [], [allPackageNames]);

  const [selectedPackages, setSelectedPackages] = useState<Set<string>>(new Set());
  const [activePackage, setActivePackage] = useState<string>("");
  const [prices, setPrices] = useState<Record<string, string>>({});
  const [packageServices, setPackageServices] = useState<Record<string, string[]>>({});
  const [isCreatingService, setIsCreatingService] = useState(false);
  const [hasSynced, setHasSynced] = useState(false);
  const [customServicesList, setCustomServicesList] = useState<string[]>([]);
  // Keyed by lowercase AZ name so V2 `string[]` drafts and V3 objects hydrate identically.
  const [customServiceTranslations, setCustomServiceTranslations] = useState<CustomServiceTranslationMap>({});
  // Picker value: a built-in icon key, a local preview of an uploaded file, or nothing (icon from the name).
  const [pendingIcon, setPendingIcon] = useState<string | undefined>();
  const [pendingIconFile, setPendingIconFile] = useState<File | null>(null);
  const [customIcons, setCustomIcons] = useState<Record<string, File>>({});
  const customIconUrls = useMemo(
    () => Object.fromEntries(Object.entries(customIcons).map(([name, file]) => [name, URL.createObjectURL(file)])),
    [customIcons],
  );
  useEffect(() => () => Object.values(customIconUrls).forEach((url) => URL.revokeObjectURL(url)), [customIconUrls]);
  const { data: allServices } = useSupportedServices(undefined) // global list only: a new gym has no services of its own yet;

  const servicesToRender = useMemo(() => {
    const apiServices = allServices || [];
    const localServices = customServicesList.map((name, idx) => ({
      id: -(idx + 1), // unique negative ID
      name,
      gymId: undefined
    }));
    const apiServiceNames = new Set(apiServices.map(s => s.name.toLowerCase()));
    const filteredLocal = localServices.filter(ls => !apiServiceNames.has(ls.name.toLowerCase()));
    return [...apiServices, ...filteredLocal];
  }, [allServices, customServicesList]);

  // Set default active category
  useEffect(() => {
    if (selectedCategoryIds.length > 0 && activeCategoryId === null) {
      setActiveCategoryId(selectedCategoryIds[0]);
    }
  }, [selectedCategoryIds, activeCategoryId]);

  // Robust State Synchronization
  useEffect(() => {
    if (!allPackageNames || allPackageNames.length === 0 || hasSynced) return;

    if (step6Data) {
      if (allServices === undefined) return; // Wait for supported services to load
      
      const pkgs = new Set<string>();
      const prcs: Record<string, string> = {};
      const svcs: Record<string, string[]> = {};
      
      const localCustoms = new Set<string>();
      const translations: CustomServiceTranslationMap = {};

      step6Data.subscriptions.forEach(s => {
        const found = allPackageNames.find(p => p.id === s.packageId);
        if (found) {
          const key = `${s.categoryId}_${found.name}`;
          pkgs.add(key);
          prcs[key] = s.dailyPrice.toString();
          const names: string[] = [];
          if (s.supportedServicesId && allServices) {
            const resolvedNames = s.supportedServicesId
              .map((id: number) => allServices.find(as => as.id === id)?.name)
              .filter((name: string | undefined): name is string => !!name);
            names.push(...resolvedNames);
          }
          if (s.customServices) {
            const normalized = normalizeCustomServices(s.customServices);
            names.push(...normalized.map(cs => cs.name));
            normalized.forEach(cs => {
              localCustoms.add(cs.name);
              if (cs.nameEn || cs.nameRu) {
                translations[localeKey(cs.name)] = { nameEn: cs.nameEn, nameRu: cs.nameRu };
              }
            });
          }
          svcs[key] = names;
        }
      });

      setSelectedPackages(pkgs);
      const firstActiveKey = pkgs.size > 0 ? Array.from(pkgs)[0] : "";
      if (firstActiveKey) {
        const index = firstActiveKey.indexOf('_');
        const firstActiveCat = Number(firstActiveKey.substring(0, index));
        const firstActivePkg = firstActiveKey.substring(index + 1);
        setActiveCategoryId(firstActiveCat);
        setActivePackage(firstActivePkg);
      } else {
        if (selectedCategoryIds.length > 0) setActiveCategoryId(selectedCategoryIds[0]);
        setActivePackage(allPackageNames[0].name);
      }
      setPrices(prcs);
      setPackageServices(svcs);
      if (localCustoms.size > 0) {
        setCustomServicesList(Array.from(localCustoms));
      }
      setCustomServiceTranslations(translations);
      setHasSynced(true);
    } else {
      if (selectedCategoryIds.length > 0) {
        const firstCatId = selectedCategoryIds[0];
        setActiveCategoryId(firstCatId);
        const firstPkg = allPackageNames[0].name;
        setSelectedPackages(new Set([`${firstCatId}_${firstPkg}`]));
        setActivePackage(firstPkg);
      }
      setPrices({});
      setPackageServices({});
      setHasSynced(true);
    }
  }, [allPackageNames, allServices, step6Data, hasSynced, PACKAGES, selectedCategoryIds]);
  
  const [pendingService, setPendingService] = useState<string | null>(null);
  const validateStep6 = useValidateGymStep6V3();

  const clearPendingService = () => {
    setPendingService(null);
    setPendingIcon(undefined);
    setPendingIconFile(null);
    setIsCreatingService(false);
  };

  const togglePackage = (pkg: string) => {
    if (activeCategoryId === null) return;
    const key = `${activeCategoryId}_${pkg}`;
    setSelectedPackages((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleConfirmService = async () => {
    if (!pendingService || !pendingService.trim()) {
      setPendingService(null);
      return;
    }

    const trimmedName = pendingService.trim();

    // Nothing is saved on the server until "Zalı yarat": new services travel with create-complete.
    const alreadyExists = servicesToRender.some(s => s.name.toLowerCase() === trimmedName.toLowerCase());
    if (alreadyExists) {
      toast.error("Bu xidmət artıq mövcuddur");
      return;
    }
    
    // Gym services only take an image file: a built-in (or automatic) icon is drawn into a PNG.
    let iconFile: File;
    try {
      iconFile = pendingIconFile && isCustomIcon(pendingIcon)
        ? pendingIconFile
        : await iconToPngFile(pendingIcon && SERVICE_ICONS[pendingIcon] ? SERVICE_ICONS[pendingIcon].icon : serviceIcon(trimmedName));
    } catch {
      toast.error("İkon hazırlanmadı, başqa ikon seçin");
      return;
    }

    setCustomServicesList(prev => [...prev, trimmedName]);
    setCustomIcons(prev => ({ ...prev, [trimmedName]: iconFile }));
    if (activePackage && activeCategoryId !== null) {
      const key = `${activeCategoryId}_${activePackage}`;
      setPackageServices(prev => {
        const current = prev[key] || [];
        if (!current.includes(trimmedName)) {
          return { ...prev, [key]: [...current, trimmedName] };
        }
        return prev;
      });
    }
    clearPendingService();
  };

  const toggleServiceSelection = (svcName: string) => {
    if (!activePackage || activeCategoryId === null) return;
    const key = `${activeCategoryId}_${activePackage}`;
    setPackageServices(prev => {
      const current = prev[key] || [];
      const isSelected = current.includes(svcName);
      if (isSelected) {
        return { ...prev, [key]: current.filter(s => s !== svcName) };
      } else {
        return { ...prev, [key]: [...current, svcName] };
      }
    });
  };

  const handleDeleteService = async (id: number, svcName: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (id >= 0) return; // built-in services are shared by every gym; only this draft's own ones can be removed
    setCustomServicesList(prev => prev.filter(name => name !== svcName));
    setCustomServiceTranslations(prev => {
      const next = { ...prev };
      delete next[localeKey(svcName)];
      return next;
    });
    setPackageServices(prev => {
      const updated: Record<string, string[]> = {};
      Object.keys(prev).forEach(key => {
        updated[key] = prev[key].filter(name => name !== svcName);
      });
      return updated;
    });
  };

  const handleNext = async () => {
    if (!allPackageNames) return;

    const serviceIcons: File[] = [];
    const processedPackages = new Set<string>();

    const subscriptions = Array.from(selectedPackages).map(key => {
      const index = key.indexOf('_');
      const catId = Number(key.substring(0, index));
      const pkgName = key.substring(index + 1);

      const pkgInfo = allPackageNames.find(p => p.name === pkgName);
      const serviceNames = packageServices[key] || [];
      const serviceIds: number[] = [];
      const customServices: LocalizedServiceNameRequest[] = [];

      const pkgId = pkgInfo?.id || 0;
      const uniqKey = `${pkgId}_${catId}`;
      const isNewPackage = !processedPackages.has(uniqKey);
      if (isNewPackage) {
        processedPackages.add(uniqKey);
      }

      serviceNames.forEach(name => {
        const found = allServices?.find(s => s.name === name);
        if (found && found.id > 0) {
          serviceIds.push(found.id);
        } else {
          customServices.push(localizedName(name, customServiceTranslations[localeKey(name)]));
          if (isNewPackage) {
            const file = customIcons[name];
            if (file) {
              serviceIcons.push(file);
            } else {
              const dummyFile = new File([new Blob([""], { type: "image/png" })], "empty.png", { type: "image/png" });
              serviceIcons.push(dummyFile);
            }
          }
        }
      });

      return {
        packageId: pkgId,
        categoryId: catId,
        dailyPrice: Number(prices[key]) || 0,
        supportedServicesId: serviceIds,
        customServices: customServices
      };
    });

    if (subscriptions.length === 0) {
      toast.error("Ən azı bir abunəlik paketi seçilməlidir");
      return;
    }

    try {
      const payload: GymCreateStep6RequestV3 = { subscriptions };
      await validateStep6.mutateAsync({ payload, serviceIcons });
      setStep6Data({ ...payload, serviceIcons });
      onNext();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || "Abunəlik məlumatları yanlışdır");
    }
  };

  const savingStep6 = validateStep6.isPending;

  if (packagesLoading) {
      return (
          <div className="flex-1 py-20 flex flex-col justify-center items-center text-slate-400 gap-3">
              <Loader2 className="animate-spin" size={32} />
              <span className="font-medium">Paketlər yüklənir...</span>
          </div>
      );
  }

  if (!allPackageNames || allPackageNames.length === 0) {
      return (
          <div className="flex-1 py-20 flex flex-col justify-center items-center text-slate-400 gap-3 italic">
              Paket tapılmadı
          </div>
      );
  }

  const activePriceKey = activeCategoryId !== null ? `${activeCategoryId}_${activePackage}` : "";

  const resetAll = () => {
    const { resetStep6Data } = useGymStore.getState();
    resetStep6Data();
    setSelectedPackages(new Set());
    setPrices({});
    setPackageServices({});
    setCustomIcons({});
    setPendingIcon(undefined);
    setPendingIconFile(null);
    if (selectedCategoryIds.length > 0) setActiveCategoryId(selectedCategoryIds[0]);
  };

  // Cards in tier order (Bronze → Platinum), whatever order the API returns.
  const tierRank = (p: { id: number; name: string }) => {
    const tier = planTier(String(p.id), p.name);
    return tier ? PLAN_ORDER.indexOf(tier) : PLAN_ORDER.length;
  };
  const packageCards = [...allPackageNames].sort((a, b) => tierRank(a) - tierRank(b));
  const activePackageInfo = allPackageNames.find((p) => p.name === activePackage);
  const activeIncluded = selectedPackages.has(activePriceKey);
  const activeServices = activePriceKey ? packageServices[activePriceKey] ?? [] : [];

  // Money: digits with at most one dot and two decimals ("12.50").
  const setPrice = (key: string, raw: string) => {
    const cleaned = raw.replace(",", ".").replace(/[^\d.]/g, "");
    const [whole, ...rest] = cleaned.split(".");
    const value = rest.length ? `${whole}.${rest.join("").slice(0, 2)}` : whole;
    setPrices((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <div className="flex w-full flex-col gap-6 animate-in fade-in duration-300">
      <StepHeader title="Abunəlik və xidmətlər" hint="Zalın hansı paketlərdə olduğunu, bir giriş qiymətini və hər paketə daxil olan xidmətləri seçin." />

      {selectedCategoryIds.length > 1 && (
        <div role="tablist" aria-label="Kateqoriya" className="flex flex-wrap gap-2">
          {selectedCategoryIds.map((catId: number) => {
            const catName = categoriesData?.items?.find(c => c.id === catId)?.name || `Kateqoriya ${catId}`;
            return (
              <button
                key={catId}
                type="button"
                role="tab"
                aria-selected={activeCategoryId === catId}
                onClick={() => {
                  setActiveCategoryId(catId);
                  if (PACKAGES.length > 0 && !activePackage) setActivePackage(PACKAGES[0]);
                }}
                className={cn(CHOICE, activeCategoryId === catId && CHOICE_ON)}
              >
                {catName}
              </button>
            );
          })}
        </div>
      )}

      <Section title="Paketlər" hint="Zalın daxil olduğu paketləri yandırın və bir giriş qiymətini yazın. Xidmətləri seçmək üçün paketə klikləyin.">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {packageCards.map((pkg) => {
            const key = activeCategoryId !== null ? `${activeCategoryId}_${pkg.name}` : "";
            const included = selectedPackages.has(key);
            const active = activePackage === pkg.name;
            const count = packageServices[key]?.length ?? 0;
            return (
              <div
                key={pkg.id}
                onClick={() => setActivePackage(pkg.name)}
                className={cn(
                  "flex cursor-pointer flex-col gap-3 rounded-[6px] border bg-white p-3.5 transition-[border-color,box-shadow]",
                  active ? "border-[#00b4cc] shadow-[0_0_0_3px_rgba(0,180,204,0.12)]" : "border-[#e6ebf0] hover:border-[#c9d3dc]",
                  !included && "bg-[#fafbfc]",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <PlanBadge id={pkg.id} name={pkg.name} muted={!included} />
                  <span onClick={(e) => e.stopPropagation()}>
                    <Switch
                      checked={included}
                      onCheckedChange={() => {
                        togglePackage(pkg.name);
                        setActivePackage(pkg.name);
                      }}
                      aria-label={`${pkg.name} bu zalda var`}
                      className={SWITCH_CLASS}
                    />
                  </span>
                </div>
                {included ? (
                  <>
                    <label className="flex flex-col gap-1" onClick={(e) => e.stopPropagation()}>
                      <span className="text-[12px] font-medium text-[#64748b]">Bir giriş qiyməti</span>
                      <span className="relative">
                        <input
                          inputMode="decimal"
                          value={prices[key] ?? ""}
                          onChange={(e) => setPrice(key, e.target.value)}
                          onFocus={() => setActivePackage(pkg.name)}
                          placeholder="0.00"
                          aria-label={`${pkg.name} bir giriş qiyməti`}
                          className={cn(FIELD, "h-10 pr-12 tabular-nums")}
                        />
                        <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[12px] font-semibold text-[#94a3b8]">AZN</span>
                      </span>
                    </label>
                    <span className={cn("text-[12.5px] font-medium", count ? "text-[#00808f]" : "text-[#94a3b8]")}>
                      {count ? `${count} xidmət seçilib` : "Xidmət seçilməyib"}
                    </span>
                  </>
                ) : (
                  <span className="flex h-[86px] items-center text-[13px] text-[#94a3b8]">Bu zal paketdə deyil</span>
                )}
              </div>
            );
          })}
        </div>
      </Section>

      <Section
        title={activePackage ? `${activePackage} xidmətləri` : "Xidmətlər"}
        hint={activeIncluded ? "Bu paketlə gələn istifadəçilərin istifadə edə biləcəyi xidmətləri seçin." : undefined}
      >
        {!activeIncluded ? (
          <div className="flex items-center gap-3 rounded-[6px] border border-dashed border-[#dfe5eb] bg-[#fafbfc] px-4 py-5 text-[13px] text-[#64748b]">
            {activePackageInfo ? <PlanBadge id={activePackageInfo.id} name={activePackageInfo.name} muted /> : null}
            Xidmətləri seçmək üçün əvvəlcə bu paketi yandırın.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {servicesToRender.map((svc: any) => {
              const isSelected = activeServices.includes(svc.name);
              const stored = svc.iconImageUrl || svc.iconUrl;
              const iconUrl = stored ? getImageUrl(stored) : customIconUrls[svc.name];
              return (
                <div
                  key={svc.id}
                  role="checkbox"
                  aria-checked={isSelected}
                  tabIndex={0}
                  onClick={() => toggleServiceSelection(svc.name)}
                  onKeyDown={(e) => {
                    if (e.key === " " || e.key === "Enter") {
                      e.preventDefault();
                      toggleServiceSelection(svc.name);
                    }
                  }}
                  className={cn(
                    "group flex h-11 cursor-pointer items-center gap-2.5 rounded-[6px] border px-3 text-[13.5px] font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-[#00b4cc]/20",
                    isSelected ? "border-[#00b4cc] bg-[#00b4cc]/[0.06] text-[#14234b]" : "border-[#e6ebf0] bg-white text-[#476c8c] hover:border-[#c9d3dc]",
                  )}
                >
                  <span className={cn("flex size-[18px] shrink-0 items-center justify-center rounded-[4px] border transition-colors", isSelected ? "border-[#00b4cc] bg-[#00b4cc] text-white" : "border-[#c9d3dc] bg-white")}>
                    {isSelected && <Check size={12} strokeWidth={3} />}
                  </span>
                  <ServiceIcon text={svc.name} picked={iconUrl} size={20} className="rounded-[4px]" />
                  <span className="min-w-0 flex-1 truncate">{svc.name}</span>
                  {svc.id < 0 ? (
                    <button
                      type="button"
                      onClick={(e) => handleDeleteService(svc.id, svc.name, e)}
                      title="Xidməti sil"
                      aria-label={`${svc.name} xidmətini sil`}
                      className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-[4px] text-[#94a3b8] transition-colors hover:bg-[#e5484d]/10 hover:text-[#c62a2f]"
                    >
                      <Trash2 size={14} />
                    </button>
                  ) : null}
                </div>
              );
            })}

            {isCreatingService ? (
              <div className="flex flex-col gap-3 rounded-[6px] border border-[#00b4cc] bg-white p-3 sm:col-span-2 lg:col-span-3">
                <div className="flex gap-2">
                  <IconPicker
                    text={pendingService ?? ""}
                    value={pendingIcon}
                    onChange={setPendingIcon}
                    onFile={async (file) => {
                      setPendingIconFile(file);
                      return URL.createObjectURL(file);
                    }}
                    large
                  />
                  <input
                    autoFocus
                    value={pendingService ?? ""}
                    onChange={(e) => setPendingService(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleConfirmService();
                      } else if (e.key === "Escape") clearPendingService();
                    }}
                    placeholder="Yeni xidmətin adı (məs: Sauna)"
                    aria-label="Yeni xidmətin adı"
                    className={cn(FIELD, "h-10")}
                  />
                </div>
                <p className="-mt-1 text-[12px] text-[#64748b]">Soldakı ikona klikləyib ikon seçin və ya öz ikonunuzu yükləyin. Seçməsəniz, ad üzrə avtomatik seçilir.</p>
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={clearPendingService} className={cn(SECONDARY_BUTTON, "min-w-[110px]")}>Ləğv et</button>
                  <button type="button" onClick={handleConfirmService} disabled={!pendingService?.trim()} className={cn(PRIMARY_BUTTON, "min-w-[110px] disabled:opacity-50")}>Əlavə et</button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setIsCreatingService(true)}
                className="flex h-11 cursor-pointer items-center justify-center gap-2 rounded-[6px] border border-dashed border-[#c9d3dc] bg-[#fafbfc] text-[13px] font-medium text-[#476c8c] transition-colors hover:border-[#00b4cc] hover:text-[#00b4cc]"
              >
                <Plus size={16} /> Yeni xidmət
              </button>
            )}
          </div>
        )}
      </Section>

      <StepFooter onReset={resetAll} onNext={handleNext} busy={savingStep6} />
    </div>
  );
}
