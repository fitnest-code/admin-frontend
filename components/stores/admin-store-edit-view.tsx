"use client";

import { useObjectUrl } from "@/lib/hooks/use-object-url";
import { useGeocodeSearch } from "@/lib/hooks/use-geocode-search";
import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ImagePlus, Loader2, Plus, Trash2, Undo2 } from "lucide-react";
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

const field =
  "h-9 w-full min-w-0 rounded-[8px] border border-[#011729]/[0.1] bg-white px-3 text-sm text-[#14234b] outline-none transition-colors placeholder:text-[#94a3b8] hover:border-[#011729]/[0.18] focus:border-[#00b4cc] focus:ring-2 focus:ring-[#00b4cc]/20";
const newRowId = () => Math.random().toString(36).slice(2, 11);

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
  const [discounts, setDiscounts] = useState<{ id: string; packageId: string; discount: string }[]>([]);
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
    setDiscounts(
      data.discounts.length > 0
        ? [...data.discounts].sort((a, b) => a.packageId - b.packageId).map((d) => ({
            id: newRowId(),
            packageId: String(d.packageId),
            discount: String(d.discountPercent),
          }))
        : [{ id: newRowId(), packageId: "", discount: "10" }]
    );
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
      discounts: discounts
        .filter(d => d.packageId)
        .map(d => ({ packageId: Number(d.packageId), discountPercent: Number(d.discount) })),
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
  const updateDiscount = (id: string, patch: Partial<{ packageId: string; discount: string }>) =>
    setDiscounts((rows) => rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const canAddDiscount = !allPackages || discounts.length < allPackages.length;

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
          <div className="flex flex-col gap-2">
            <div className="overflow-hidden rounded-lg border border-[#ececed]">
              {imagePreview ? (
                // eslint-disable-next-line @next/next/no-img-element -- local preview or backend media stream URL
                <img src={imagePreview} alt={name} className="h-[260px] w-full object-cover" />
              ) : (
                <div className="flex h-[260px] items-center justify-center bg-[#f7f9fb] text-sm text-[#476c8c]">Şəkil yoxdur</div>
              )}
            </div>
            <div className="flex gap-2">
              <label className="fn-control">
                <ImagePlus />
                <span>{imagePreview ? "Şəkli dəyiş" : "Şəkil yüklə"}</span>
                <input type="file" hidden accept="image/*" onChange={handleImageChange} />
              </label>
              {imageFile && (
                <button type="button" onClick={() => setImageFile(null)} className="fn-control is-ghost">
                  <Undo2 />
                  <span>Seçimi ləğv et</span>
                </button>
              )}
            </div>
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
              <select
                className={field}
                value={city}
                onChange={(e) => {
                  setCity(e.target.value);
                  if (!isBakiCity(e.target.value)) setRayon("");
                }}
              >
                <option value="">Şəhər seçin</option>
                {city && !(AZ_CITIES as readonly string[]).includes(city) && <option value={city}>{city}</option>}
                {AZ_CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </Field>
            {isBakiCity(city) && (
              <Field label="Rayon">
                <select className={field} value={rayon} onChange={(e) => setRayon(e.target.value)}>
                  <option value="">Rayon seçin</option>
                  {rayon && !(BAKI_RAYONS as readonly string[]).includes(rayon) && <option value={rayon}>{rayon}</option>}
                  {BAKI_RAYONS.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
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
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#14234b]">Paket endirimləri</h2>
              <button
                type="button"
                disabled={!canAddDiscount}
                onClick={() => setDiscounts([...discounts, { id: newRowId(), packageId: "", discount: "10" }])}
                className="fn-control is-ghost"
              >
                <Plus />
                <span>Əlavə et</span>
              </button>
            </div>
            {discounts.map((d) => (
              <div key={d.id} className="grid min-h-12 grid-cols-[1fr_96px_32px] items-center gap-2">
                <select aria-label="Paket" className={field} value={d.packageId} onChange={(e) => updateDiscount(d.id, { packageId: e.target.value })}>
                  <option value="">Paket seçin</option>
                  {allPackages
                    ?.filter((p) => String(p.id) === d.packageId || !discounts.some((o) => o.packageId === String(p.id)))
                    .map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
                <div className="relative">
                  <input
                    aria-label="Endirim faizi"
                    type="number"
                    min={0}
                    max={100}
                    className={`${field} pr-7 tabular-nums`}
                    value={d.discount}
                    onChange={(e) => updateDiscount(d.id, { discount: e.target.value })}
                  />
                  <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-[#476c8c]">%</span>
                </div>
                <button
                  type="button"
                  aria-label="Sil"
                  title="Sil"
                  onClick={() => setDiscounts(discounts.filter((r) => r.id !== d.id))}
                  className="flex size-8 cursor-pointer items-center justify-center rounded-[6px] text-[#476c8c] transition-colors hover:bg-[#fdecec] hover:text-[#c62a2f]"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
