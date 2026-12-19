"use client";

import dynamic from "next/dynamic";

interface LocationPickerMapProps {
  lat: number;
  lng: number;
  onLocationSelect?: (lat: number, lng: number) => void;
  height?: string;
  disabled?: boolean;
}

/**
 * Exported component — dynamically imported with SSR disabled.
 * This is the component you import in your forms.
 */
const LocationPickerMap = dynamic(
  () => import("./location-picker-map-inner"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[350px] w-full animate-pulse items-center justify-center rounded-[6px] bg-[#f4f6f8]">
        <span className="text-[13px] text-[#94a3b8]">Xəritə yüklənir...</span>
      </div>
    ),
  }
);

export default LocationPickerMap;
export { LocationPickerMap };
