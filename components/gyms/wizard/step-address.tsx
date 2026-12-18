"use client";

import { useState, useEffect } from "react";
import { Loader2, MapPin, Search } from "lucide-react";
import { toast } from "sonner";
import { useGymStore } from "@/lib/store/gym-store";
import { useValidateGymStep4 } from "@/lib/query/gym-query";
import { useGetAddressByCoords } from "@/lib/query/location-query";
import LocationPickerMap from "@/components/ui/location-picker-map";
import { SearchSelect } from "@/components/ui/search-select";
import { cn } from "@/lib/utils";
import { StepHeader, Field, FIELD, StepFooter } from "./wizard-ui";
import { AZ_CITIES, BAKI_RAYONS, isBakiCity } from "@/lib/constants/az-cities";

export function StepAddress({ onNext }: { onNext?: () => void }) {
  const { step4Data, setStep4Data } = useGymStore();
  const [mounted, setMounted] = useState(false);

  const [coords, setCoords] = useState<{ lat: number | ""; lng: number | "" }>({
    lat: step4Data?.lat ?? "",
    lng: step4Data?.lng ?? "",
  });

  const [isUpdatingFromCoords, setIsUpdatingFromCoords] = useState(false);
  const [city, setCity] = useState(step4Data?.city || "");
  const [rayon, setRayon] = useState(step4Data?.rayon || "");
  const [address, setAddress] = useState(step4Data?.address || "");
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [activeSuggestion, setActiveSuggestion] = useState(0);
  const [searchTimeout, setSearchTimeout] = useState<NodeJS.Timeout | null>(null);

  const shouldFetchAddress =
    mounted && typeof coords.lat === "number" && typeof coords.lng === "number" && isUpdatingFromCoords;
  const { data: addressData, isFetching: isAddressFetching } = useGetAddressByCoords(
    typeof coords.lat === "number" ? coords.lat : 0,
    typeof coords.lng === "number" ? coords.lng : 0,
    shouldFetchAddress
  );

  const validateStep4 = useValidateGymStep4();

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (isUpdatingFromCoords && !isAddressFetching && (addressData?.addressText || addressData?.city)) {
      const expectedLat = typeof coords.lat === "number" ? coords.lat : 0;
      const expectedLng = typeof coords.lng === "number" ? coords.lng : 0;
      const latDiff = Math.abs((addressData.latitude || 0) - expectedLat);
      const lngDiff = Math.abs((addressData.longitude || 0) - expectedLng);
      if (latDiff < 0.0001 && lngDiff < 0.0001) {
        if (addressData.city) setCity(addressData.city);
        setRayon(isBakiCity(addressData.city) ? addressData.rayon || "" : "");
        if (addressData.addressText) setAddress(addressData.addressText);
        setIsUpdatingFromCoords(false);
      }
    }
  }, [addressData, isAddressFetching, isUpdatingFromCoords, coords.lat, coords.lng]);

  const debouncedSearch = (query: string) => {
    if (searchTimeout) clearTimeout(searchTimeout);
    if (!query || query.length < 3) {
      setSuggestions([]);
      return;
    }

    const timeout = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await fetch(`/api/v1/admin/gyms/geocoding/forward?query=${encodeURIComponent(query)}`);
        const data = await res.json();
        setSuggestions(Array.isArray(data) ? data : []);
      } catch (error) {
        console.error("Geocoding proxy error:", error);
      } finally {
        setIsSearching(false);
      }
    }, 600);
    setSearchTimeout(timeout);
  };

  const handleSelectSuggestion = (s: any) => {
    const lat = typeof s.latitude === "number" ? s.latitude : parseFloat(s.lat || 0);
    const lng = typeof s.longitude === "number" ? s.longitude : parseFloat(s.lon || 0);
    setCoords({ lat, lng });

    let suggestedText = s.addressText || s.display_name || "";
    const matchNumber = address.match(/\b\d+(?:\/[a-zA-Z0-9]+|-[a-zA-Z0-9]+|[a-zA-Z])?\b/);
    if (matchNumber && !suggestedText.includes(matchNumber[0])) {
      const parts = suggestedText.split(",");
      parts[0] = `${parts[0].trim()} ${matchNumber[0]}`;
      suggestedText = parts.join(",");
    }

    if (s.city) setCity(s.city);
    setRayon(isBakiCity(s.city) ? s.rayon || "" : "");
    setAddress(suggestedText);
    setSuggestions([]);
    setActiveSuggestion(0);
  };

  const handleNext = async () => {
    if (coords.lat === "" || coords.lng === "") {
      toast.error("Zəhmət olmasa xəritədən mütləq bir nöqtə seçin və ya koordinatları daxil edin");
      return;
    }

    try {
      const payload = {
        latitude: Number(coords.lat),
        longitude: Number(coords.lng),
      };
      await validateStep4.mutateAsync(payload);
      setStep4Data({
        cityId: 1,
        city,
        rayon: isBakiCity(city) ? rayon : "",
        address,
        lat: Number(coords.lat),
        lng: Number(coords.lng),
      });
      onNext?.();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || error.message || "Xəta baş verdi");
    }
  };

  const isPending = validateStep4.isPending;
  if (!mounted) return null;

  const displayLat = coords.lat === "" ? 40.4093 : coords.lat;
  const displayLng = coords.lng === "" ? 49.8671 : coords.lng;
  const showRayon = isBakiCity(city);

  return (
    <div className="flex w-full flex-col gap-6">
      <StepHeader title="Ünvan" hint="Şəhəri, ünvanı seçin və xəritədə yeri dəqiqləşdirin" />

      <div className={cn("grid grid-cols-1 gap-4", showRayon && "md:grid-cols-2")}>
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
          />
        </Field>

        {showRayon ? (
          <Field label="Rayon">
            <SearchSelect value={rayon} onChange={setRayon} options={BAKI_RAYONS} placeholder="Rayon seçin" searchPlaceholder="Rayon axtar..." aria-label="Rayon" />
          </Field>
        ) : null}
      </div>

      <div className="relative flex flex-col gap-1.5">
        <Field label="Ünvan">
          <div className="relative">
            <Search size={16} aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[#94a3b8]" />
            <input
              placeholder="Küçə / ünvan (Məs: Heydər Əliyev pr. 101)"
              value={isAddressFetching ? "Ünvan təyin edilir..." : address}
              onChange={(e) => {
                setAddress(e.target.value);
                setActiveSuggestion(0);
                debouncedSearch(e.target.value);
              }}
              onBlur={() => setSuggestions([])}
              onKeyDown={(e) => {
                if (!suggestions.length) return;
                if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                  e.preventDefault();
                  setActiveSuggestion((i) => Math.min(suggestions.length - 1, Math.max(0, i + (e.key === "ArrowDown" ? 1 : -1))));
                } else if (e.key === "Enter") {
                  e.preventDefault();
                  handleSelectSuggestion(suggestions[activeSuggestion]);
                } else if (e.key === "Escape") {
                  setSuggestions([]);
                }
              }}
              role="combobox"
              aria-expanded={suggestions.length > 0}
              aria-autocomplete="list"
              className={cn(FIELD, "pl-10 pr-10")}
            />
            {(isAddressFetching || isSearching) && (
              <Loader2 className="absolute top-1/2 right-3.5 -translate-y-1/2 animate-spin text-[#00b4cc]" size={16} />
            )}
          </div>
        </Field>

        {suggestions.length > 0 && (
          <ul role="listbox" aria-label="Ünvan təklifləri" className="absolute top-full right-0 left-0 z-[1000] mt-1 max-h-72 overflow-y-auto rounded-[6px] border border-[#e6ebf0] bg-white p-1 shadow-[0_12px_32px_-12px_rgba(2,22,42,0.25)]">
            {suggestions.map((s, i) => {
              const text = [s.addressText, s.rayon, s.city].filter(Boolean).join(", ") || s.display_name || "";
              const shortText = s.addressText || text.split(",")[0] || text;
              return (
                <li key={i}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={i === activeSuggestion}
                    // mousedown keeps the input from blurring (which closes the list) before the click lands
                    onMouseDown={(e) => e.preventDefault()}
                    onMouseEnter={() => setActiveSuggestion(i)}
                    onClick={() => handleSelectSuggestion(s)}
                    className={cn(
                      "flex w-full cursor-pointer items-start gap-2.5 rounded-[4px] px-2.5 py-2 text-left transition-colors",
                      i === activeSuggestion ? "bg-[#f0f3f6]" : "",
                    )}
                  >
                    <MapPin size={15} className="mt-0.5 shrink-0 text-[#00b4cc]" />
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="truncate text-[13.5px] font-medium text-[#14234b]">{shortText}</span>
                      <span className="truncate text-[12px] text-[#64748b]">{text}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <div className="overflow-hidden rounded-[6px] border border-[#e6ebf0]">
          <LocationPickerMap
            lat={displayLat}
            lng={displayLng}
            height="360px"
            onLocationSelect={(lat, lng) => {
              setIsUpdatingFromCoords(true);
              setCoords({ lat, lng });
            }}
          />
        </div>
              </div>

      <StepFooter
        busy={isPending}
        onNext={handleNext}
        onReset={() => {
          const { resetStep4Data } = useGymStore.getState();
          resetStep4Data();
          setCoords({ lat: "", lng: "" });
          setCity("");
          setRayon("");
          setAddress("");
          setSuggestions([]);
          setIsUpdatingFromCoords(false);
        }}
      />
    </div>
  );
}
