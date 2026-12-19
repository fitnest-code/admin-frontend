"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef, useState } from "react";
import { Map as MapView, Marker, NavigationControl, setWorkerUrl } from "maplibre-gl";

setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).toString());

interface LocationPickerMapProps {
  lat: number;
  lng: number;
  onLocationSelect?: (lat: number, lng: number) => void;
  height?: string;
  disabled?: boolean;
}

/** Same look as the landing site's map: OpenFreeMap "positron", Azerbaijani names, brand pin. */
const STYLE_URL = "https://tiles.openfreemap.org/styles/positron";

const pinElement = () => {
  const el = document.createElement("div");
  el.setAttribute("aria-hidden", "true");
  el.innerHTML = `<svg width="38" height="48" viewBox="0 0 38 48" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M19 47c0 0 17-16.2 17-28A17 17 0 0 0 2 19c0 11.8 17 28 17 28Z" fill="#00b4cc" stroke="#fff" stroke-width="2.5"/>
    <circle cx="19" cy="19" r="6.5" fill="#fff"/>
  </svg>`;
  el.style.filter = "drop-shadow(0 4px 6px rgba(2,22,42,.3))";
  return el;
};

export default function LocationPickerMapInner({
  lat,
  lng,
  onLocationSelect,
  height = "350px",
  disabled = false,
}: LocationPickerMapProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapView | null>(null);
  const markerRef = useRef<Marker | null>(null);
  const onSelectRef = useRef(onLocationSelect);
  onSelectRef.current = onLocationSelect;
  const [touched, setTouched] = useState(false);
  // Without WebGL there is no map; the address fields still work.
  const [supported] = useState(() => Boolean(document.createElement("canvas").getContext("webgl2")));

  const displayLat = Number(lat) || 40.4093;
  const displayLng = Number(lng) || 49.8671;

  useEffect(() => {
    if (!supported || !boxRef.current) return;
    const map = new MapView({
      container: boxRef.current,
      style: STYLE_URL,
      center: [displayLng, displayLat],
      zoom: 15,
      dragRotate: false,
      // The page keeps scrolling when the pointer passes over the map.
      cooperativeGestures: true,
      locale: {
        "CooperativeGesturesHandler.WindowsHelpText": "Xəritəni böyütmək üçün Ctrl düyməsini basıb sürüşdürün",
        "CooperativeGesturesHandler.MacHelpText": "Xəritəni böyütmək üçün ⌘ düyməsini basıb sürüşdürün",
        "CooperativeGesturesHandler.MobileHelpText": "Xəritəni iki barmaqla hərəkət etdirin",
      },
    });
    map.addControl(new NavigationControl({ showCompass: false }), "top-right");
    map.touchZoomRotate.disableRotation();

    map.on("style.load", () => {
      for (const layer of map.getStyle().layers) {
        if (layer.type !== "symbol" || !JSON.stringify(layer.layout?.["text-field"] ?? "").includes("name")) continue;
        map.setLayoutProperty(layer.id, "text-field", ["coalesce", ["get", "name:az"], ["get", "name"]]);
      }
    });

    const marker = new Marker({ element: pinElement(), anchor: "bottom", draggable: !disabled })
      .setLngLat([displayLng, displayLat])
      .addTo(map);

    if (!disabled) {
      marker.on("dragend", () => {
        const { lat: la, lng: ln } = marker.getLngLat();
        setTouched(true);
        onSelectRef.current?.(la, ln);
      });
      map.on("click", ({ lngLat }) => {
        marker.setLngLat(lngLat);
        setTouched(true);
        onSelectRef.current?.(lngLat.lat, lngLat.lng);
      });
      map.getCanvas().style.cursor = "crosshair";
    }

    mapRef.current = map;
    markerRef.current = marker;
    return () => {
      mapRef.current = null;
      markerRef.current = null;
      map.remove();
    };
    // Created once; position changes are handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supported, disabled]);

  // New coordinates from outside (address search, typed coordinates): move the pin and follow it.
  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    if (!map || !marker) return;
    const current = marker.getLngLat();
    if (Math.abs(current.lat - displayLat) < 1e-7 && Math.abs(current.lng - displayLng) < 1e-7) return;
    marker.setLngLat([displayLng, displayLat]);
    map.flyTo({ center: [displayLng, displayLat], duration: 800 });
  }, [displayLat, displayLng]);

  if (!supported) {
    return (
      <div style={{ height }} className="flex items-center justify-center rounded-[6px] bg-[#fafbfc] text-[13px] text-[#64748b]">
        Bu brauzer xəritəni göstərə bilmir. Ünvanı yuxarıdakı xanalarla seçin.
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-[6px]" style={{ height }}>
      <div ref={boxRef} role="region" aria-label="Xəritə" className="size-full" />
      {!disabled && !touched ? (
        <div className="pointer-events-none absolute top-3 left-3 rounded-[4px] bg-white/95 px-2.5 py-1.5 text-[12px] font-medium text-[#14234b] shadow-[0_4px_12px_-4px_rgba(2,22,42,0.25)]">
          Xəritəyə klikləyin və ya pini sürüşdürün
        </div>
      ) : null}
    </div>
  );
}
