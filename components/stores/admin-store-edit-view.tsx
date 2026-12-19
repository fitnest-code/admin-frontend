"use client";

import { useObjectUrl } from "@/lib/hooks/use-object-url";
import { useGeocodeSearch } from "@/lib/hooks/use-geocode-search";
import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Edit3, ImagePlus, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { ApiError } from "@/lib/api/client";
import { IStoreStep2Payload } from "@/lib/types/stores";
import {
  type AdminStorePatchData,
  useAdminStoreDetailQuery,
  useUpdateAdminStoreMutation,
} from "@/modules/stores";
import { useSubscriptionPackages } from "@/lib/query/use-subscription-packages";
import { useGetAddressByCoords } from "@/lib/query/location-query";
import { AZ_CITIES, BAKI_RAYONS, isBakiCity } from "@/lib/constants/az-cities";
import LocationPickerMap from "@/components/ui/location-picker-map";
import { SearchSelect } from "@/components/ui/search-select";
import { PlanBadge } from "@/components/subscriptions/plan-face";

const field =
  "h-9 w-full min-w-0 rounded-[8px] border border-[#011729]/[0.1] bg-white px-3 text-sm text-[#14234b] outline-none transition-colors placeholder:text-[#94a3b8] hover:border-[#011729]/[0.18] focus:border-[#00b4cc] focus:ring-2 focus:ring-[#00b4cc]/20";
const compactSelect = "h-9 rounded-[8px] border-[#011729]/[0.1] text-sm font-normal";
const PHOTO_BTN = "flex size-7 cursor-pointer items-center justify-center rounded-[4px] bg-white shadow-sm transition-colors hover:bg-[#f6f8fa]";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="grid min-h-12 grid-cols-[140px_1fr] items-center gap-4 text-sm">
      <span className="text-[#476c8c]">{label}</span>
      {children}
    </label>
  );
}

const defaultContact: IStoreStep2Payload = {
  latitude: 0,
  longitude: 0,
  phone: "",
  email: "",
  socialUrl: "",
  workHours: { from: "09:00", to: "18:00" },
};

export function AdminStoreEditView({ storeId }: { storeId: number }) {
  const router = useRouter();
  const { data, isLoading, isError, error } = useAdminStoreDetailQuery(storeId);
  const { mutateAsync: saveStore, isPending } = useUpdateAdminStoreMutation();
  const { data: allPackages } = useSubscriptionPackages();

  const seededForId = useRef<number | null>(null);
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [rayon, setRayon] = useState("");
  const [address, setAddress] = useState("");
  const [contact, setContact] = useState<IStoreStep2Payload>(defaultContact);
  // packageId -> percent as typed; an empty field means no discount for that package
  const [discounts, setDiscounts] = useState<Record<string, string>>({});
  const photoInput = useRef<HTMLInputElement>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const imagePreview = useObjectUrl(imageFile) ?? coverUrl;

  const [isUpdatingFromCoords, setIsUpdatingFromCoords] = useState(false);

  const { suggestions, setSuggestions, isSearching, search } = useGeocodeSearch();

  // Forward Geocoding via dedicated backend proxy
  const debouncedSearch = (query: string) => {
    // Check if query is lat/lng coordinates (e.g. "40.4093, 49.8671" or "40.4093 49.8671")
    const matchCoords = query.match(/^\s*(-?\d+(?:\.\d+)?)\s*[\s,]\s*(-?\d+(?:\.\d+)?)\s*$/);
    if (matchCoords) {
      const lat = parseFloat(matchCoords[1]);
      const lng = parseFloat(matchCoords[2]);
      if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
        setContact(prev => ({ ...prev, latitude: lat, longitude: lng }));
        setIsUpdatingFromCoords(true);
        search('');
        return;
      }
    }

    search(query);
  };

  const handleSelectSuggestion = (s: any) => {
    const lat = typeof s.latitude === "number" ? s.latitude : parseFloat(s.lat || 0);
    const lng = typeof s.longitude === "number" ? s.longitude : parseFloat(s.lon || 0);
    setContact(prev => ({ ...prev, latitude: lat, longitude: lng }));

    const suggestedText = s.addressText || s.display_name || "";
    
    // Extract custom typed numbers/house indicators missing from the map result
    const matchNumber = address.match(/\b\d+(?:\/[a-zA-Z0-9]+|-[a-zA-Z0-9]+|[a-zA-Z])?\b/);
    
    if (matchNumber && !suggestedText.includes(matchNumber[0])) {
      const parts = suggestedText.split(',');
      parts[0] = `${parts[0].trim()} ${matchNumber[0]}`;
      setAddress(parts.join(', '));
    } else {
      setAddress(suggestedText);
    }
    if (s.city) setCity(s.city);
    setRayon(isBakiCity(s.city) ? (s.rayon || "") : "");
    
    setSuggestions([]);
  };

  // 1. Reverse Geocoding when coordinates are typed manually
  const hasCoordinates = contact.latitude !== 0 && contact.longitude !== 0 && contact.latitude != null && contact.longitude != null;
  const { data: addressData, isFetching: isAddressFetching } = useGetAddressByCoords(
    contact.latitude || 0,
    contact.longitude || 0,
    isUpdatingFromCoords && hasCoordinates
  );


  // Sync reverse geocoding result to address field
  useEffect(() => {
    if (isUpdatingFromCoords && !isAddressFetching && (addressData?.addressText || addressData?.city)) {
      const latDiff = Math.abs((addressData.latitude || 0) - (contact.latitude || 0));
      const lngDiff = Math.abs((addressData.longitude || 0) - (contact.longitude || 0));
      if (latDiff < 0.0001 && lngDiff < 0.0001) {
        if (addressData.city) setCity(addressData.city);
        setRayon(isBakiCity(addressData.city) ? (addressData.rayon || "") : "");
        if (addressData.addressText) setAddress(addressData.addressText);
        setIsUpdatingFromCoords(false); // Reset
      }
    }
  }, [addressData, isAddressFetching, isUpdatingFromCoords, contact.latitude, contact.longitude]);

  useEffect(() => {
    if (!data) return;
    if (seededForId.current === data.id) return;
    seededForId.current = data.id;
    
    setName(data.name);
    setCity(data.city || "");
    setRayon(data.rayon || "");
    setAddress(data.address || "");
    setCoverUrl(data.coverImageUrl);
    setContact({
      latitude: data.latitude,
      longitude: data.longitude,
      city: data.city || "",
      rayon: data.rayon || "",
      phone: data.phone,
      email: data.email,
      socialUrl: data.socialUrl,
      workHours: { ...data.workHours },
    });
    setIsUpdatingFromCoords(false);
    setDiscounts(Object.fromEntries(data.discounts.filter((d) => d.discountPercent > 0).map((d) => [String(d.packageId), String(d.discountPercent)])));
  }, [data]);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageFile(file);
    }
  };

  async function handleSave() {
    if (!name.trim()) return toast.error("Mağaza adı mütləqdir");
    if (!address.trim()) return toast.error("Ünvan mütləqdir");
    const badPercent = Object.values(discounts).some((v) => v.trim() !== "" && !(Number(v) >= 0 && Number(v) <= 100));
    if (badPercent) return toast.error("Endirim 0 ilə 100 arasında olmalıdır");

    const patchData: AdminStorePatchData = {
      name: name.trim(),
      latitude: Number(contact.latitude),
      longitude: Number(contact.longitude),
      phone: contact.phone.trim(),
      email: contact.email.trim(),
      socialUrl: contact.socialUrl.trim(),
      socialUrlProvided: true,
      workHours: { ...contact.workHours },
      workHoursProvided: true,
      discounts: Object.entries(discounts)
        .filter(([, v]) => Number(v) > 0) // 0 or blank = no discount
        .map(([packageId, v]) => ({ packageId: Number(packageId), discountPercent: Number(v) })),
      address: address.trim(),
      city: city.trim() || undefined,
      rayon: isBakiCity(city) ? (rayon.trim() || undefined) : undefined,
    };

    try {
      await saveStore({ id: storeId, data: patchData, photo: imageFile });
      toast.success("Mağaza yeniləndi");
      router.push(`/stores/${storeId}`);
    } catch (e: unknown) {
      toast.error(e instanceof ApiError ? e.message : "Yeniləmə alınmadı");
    }
  }

  if (isLoading) return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <Loader2 className="animate-spin text-[#00B4CC]" size={28} />
    </div>
  );

  if (isError || !data) return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4">
      <p className="font-medium text-red-500">{error instanceof Error ? error.message : "Mağaza tapılmadı"}</p>
      <button type="button" onClick={() => router.push("/stores")} className="fn-control">Mağazalara qayıt</button>
    </div>
  );

  const back = () => router.push(`/stores/${storeId}`);
  const packages = [...(allPackages ?? [])].sort((a, b) => a.id - b.id);

  return (
    <div className="flex w-full flex-col gap-5 font-sans">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={back}
            aria-label="Mağazaya qayıt"
            title="Mağazaya qayıt"
            className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-[6px] text-[#476c8c] transition-colors hover:bg-[#f4f8fa] hover:text-[#14234b]"
          >
            <ArrowLeft size={18} />
          </button>
          <h1 className="truncate text-lg font-semibold text-[#14234b]">{name || data.name}</h1>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={back} className="fn-control">Ləğv et</button>
          <button
            type="button"
            onClick={handleSave}
            disabled={isPending}
            className="fn-control border-[#00b4cc]! bg-[#00b4cc]! text-white! hover:border-[#00a3b8]! hover:bg-[#00a3b8]!"
          >
            {isPending && <Loader2 className="animate-spin" />}
            <span>Yadda saxla</span>
          </button>
        </div>
      </header>

      <div className="grid gap-8 rounded-xl border border-[#ececed] bg-white p-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section className="flex flex-col gap-6">
          <div className="group relative overflow-hidden rounded-lg border border-[#ececed]">
            <input ref={photoInput} type="file" hidden accept="image/*" onChange={handleImageChange} />
            {imagePreview ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element -- local preview or backend media stream URL */}
                <img src={imagePreview} alt={name} className="h-[260px] w-full object-cover" />
                <div className="absolute top-2 right-2 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                  <button type="button" title="Dəyiş" aria-label="Şəkli dəyiş" onClick={() => photoInput.current?.click()} className={`${PHOTO_BTN} text-[#14234b]`}>
                    <Edit3 size={14} />
                  </button>
                  {/* The update API can't remove a stored photo, so Sil only drops a newly chosen one. */}
                  {imageFile && (
                    <button type="button" title="Sil" aria-label="Seçilmiş şəkli sil" onClick={() => setImageFile(null)} className={`${PHOTO_BTN} text-[#e5484d]`}>
                      <X size={14} />
                    </button>
                  )}
                </div>
              </>
            ) : (
              <button
                type="button"
                onClick={() => photoInput.current?.click()}
                className="flex h-[260px] w-full cursor-pointer flex-col items-center justify-center gap-2 bg-[#f7f9fb] text-sm text-[#476c8c] transition-colors hover:bg-[#f0f4f7]"
              >
                <ImagePlus size={20} />
                <span>Şəkil yüklə</span>
              </button>
            )}
          </div>

          <div>
            <h2 className="mb-2 text-sm font-semibold text-[#14234b]">Əlaqə</h2>
            <Field label="Mağaza adı">
              <input className={field} value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label="Telefon">
              <input className={field} type="tel" value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} />
            </Field>
            <Field label="E-poçt">
              <input className={field} type="email" value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} />
            </Field>
            <Field label="Link">
              <input className={field} type="url" placeholder="https://" value={contact.socialUrl} onChange={(e) => setContact({ ...contact, socialUrl: e.target.value })} />
            </Field>
            <Field label="İş saatları">
              <div className="flex items-center gap-2">
                <input type="time" className={`${field} tabular-nums`} value={contact.workHours.from} onChange={(e) => setContact({ ...contact, workHours: { ...contact.workHours, from: e.target.value } })} />
                <span className="text-[#476c8c]">–</span>
                <input type="time" className={`${field} tabular-nums`} value={contact.workHours.to} onChange={(e) => setContact({ ...contact, workHours: { ...contact.workHours, to: e.target.value } })} />
              </div>
            </Field>
          </div>
        </section>

        <section className="flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <div className="overflow-hidden rounded-lg border border-[#ececed]">
              <LocationPickerMap
                lat={contact.latitude || 40.4093}
                lng={contact.longitude || 49.8671}
                height="260px"
                onLocationSelect={(lat, lng) => {
                  setContact((prev) => ({ ...prev, latitude: lat, longitude: lng }));
                  setIsUpdatingFromCoords(true);
                  setAddress("");
                }}
              />
            </div>
          </div>

          <div>
            <h2 className="mb-2 text-sm font-semibold text-[#14234b]">Ünvan</h2>
            <Field label="Şəhər">
              <SearchSelect
                value={city}
                onChange={(next) => {
                  setCity(next);
                  if (!isBakiCity(next)) setRayon("");
                }}
                options={AZ_CITIES}
                placeholder="Şəhər seçin"
                searchPlaceholder="Şəhər axtar..."
                aria-label="Şəhər"
                className={compactSelect}
              />
            </Field>
            {isBakiCity(city) && (
              <Field label="Rayon">
                <SearchSelect
                  value={rayon}
                  onChange={setRayon}
                  options={BAKI_RAYONS}
                  placeholder="Rayon seçin"
                  searchPlaceholder="Rayon axtar..."
                  aria-label="Rayon"
                  className={compactSelect}
                />
              </Field>
            )}
            <Field label="Küçə, bina">
              <div className="relative">
                <input
                  className={`${field} pr-9`}
                  value={isAddressFetching ? "Ünvan təyin edilir..." : address}
                  placeholder="Ünvan və ya koordinat (40.40, 49.86)"
                  onChange={(e) => {
                    setAddress(e.target.value);
                    debouncedSearch(e.target.value);
                  }}
                />
                {(isAddressFetching || isSearching) && (
                  <Loader2 className="absolute top-2.5 right-3 animate-spin text-[#00B4CC]" size={16} />
                )}
                {suggestions.length > 0 && (
                  <div className="absolute top-full right-0 left-0 z-[1000] mt-1 overflow-hidden rounded-[8px] border border-[#ececed] bg-white shadow-lg">
                    {suggestions.map((s, i) => {
                      const text = s.addressText || s.display_name || "";
                      return (
                        <button
                          key={i}
                          type="button"
                          onClick={() => handleSelectSuggestion(s)}
                          className="flex w-full cursor-pointer flex-col gap-0.5 border-b border-[#f1f4f6] px-3 py-2 text-left text-sm last:border-0 hover:bg-[#f4f8fa]"
                        >
                          <span className="text-[#14234b]">{text.split(",")[0] || text}</span>
                          <span className="truncate text-xs text-[#476c8c]">{text}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </Field>
          </div>

          <div>
            <h2 className="mb-2 text-sm font-semibold text-[#14234b]">Paket endirimləri</h2>
            {packages.map((p) => (
              <div key={p.id} className="flex min-h-12 items-center justify-between gap-4">
                <PlanBadge className="min-w-[96px]" id={p.id} name={p.name} />
                <div className="relative w-28">
                  <input
                    aria-label={`${p.name} endirimi`}
                    type="number"
                    min={0}
                    max={100}
                    placeholder="—"
                    className={`${field} pr-7 text-right tabular-nums`}
                    value={discounts[String(p.id)] ?? ""}
                    onChange={(e) => setDiscounts((prev) => ({ ...prev, [String(p.id)]: e.target.value }))}
                    onBlur={(e) => {
                      if (e.target.value.trim() !== "" && Number(e.target.value) === 0) setDiscounts((prev) => ({ ...prev, [String(p.id)]: "" }));
                    }}
                  />
                  <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-[#476c8c]">%</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
