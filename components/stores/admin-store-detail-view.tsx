"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Pencil, RefreshCw } from "lucide-react";
import { useAdminStoreDetailQuery } from "@/modules/stores";
import { useSubscriptionPackages } from "@/lib/query/use-subscription-packages";
import { PlanBadge } from "@/components/subscriptions/plan-face";
import LocationPickerMap from "@/components/ui/location-picker-map";

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[140px_1fr] gap-4 py-2.5 text-sm">
      <dt className="text-[#476c8c]">{label}</dt>
      <dd className="min-w-0 break-words text-[#14234b]">{children || "—"}</dd>
    </div>
  );
}

const link = "text-[#007a85] hover:underline";

export function AdminStoreDetailView({ storeId }: { storeId: number }) {
  const router = useRouter();
  const { data, isLoading, isError, error } = useAdminStoreDetailQuery(storeId);
  const { data: packages } = useSubscriptionPackages();

  if (isLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <RefreshCw className="animate-spin text-[#00B4CC]" size={28} />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4">
        <p className="font-medium text-red-500">{error instanceof Error ? error.message : "Mağaza tapılmadı"}</p>
        <button type="button" onClick={() => router.push("/stores")} className="fn-control">Mağazalara qayıt</button>
      </div>
    );
  }

  const active = data.status === "ACTIVE";
  const hours = data.workHours.from && data.workHours.to ? `${data.workHours.from} – ${data.workHours.to}` : "";
  const hasLocation = Number.isFinite(data.latitude) && Number.isFinite(data.longitude) && (data.latitude !== 0 || data.longitude !== 0);

  return (
    <div className="flex w-full flex-col gap-5 font-sans">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={() => router.push("/stores")}
            aria-label="Mağazalara qayıt"
            title="Mağazalara qayıt"
            className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-[6px] text-[#476c8c] transition-colors hover:bg-[#f4f8fa] hover:text-[#14234b]"
          >
            <ArrowLeft size={18} />
          </button>
          <h1 className="truncate text-lg font-semibold text-[#14234b]" title={data.name}>{data.name}</h1>
          <span className={`ml-1 shrink-0 rounded-[4px] px-2 py-0.5 text-xs font-medium ${active ? "bg-[#00b4cc]/[0.13] text-[#007a85]" : "bg-[#011729]/[0.06] text-[#476c8c]"}`}>
            {active ? "Aktiv" : "Deaktiv"}
          </span>
        </div>
        <button type="button" onClick={() => router.push(`/stores/${storeId}/edit`)} className="fn-control">
          <Pencil />
          <span>Redaktə et</span>
        </button>
      </header>

      <div className="grid gap-8 rounded-xl border border-[#ececed] bg-white p-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section className="flex flex-col gap-6">
          {data.coverImageUrl && (
            // eslint-disable-next-line @next/next/no-img-element -- backend media stream URL
            <img src={data.coverImageUrl} alt={data.name} className="aspect-[16/9] w-full rounded-lg object-cover" />
          )}
          <dl className="divide-y divide-[#eef1f4]">
            <Row label="Ünvan">{[data.address, data.rayon, data.city].filter(Boolean).join(", ")}</Row>
            <Row label="Telefon">{data.phone && <a href={`tel:${data.phone}`} className={link}>{data.phone}</a>}</Row>
            <Row label="E-poçt">{data.email && <a href={`mailto:${data.email}`} className={link}>{data.email}</a>}</Row>
            <Row label="Link">
              {/^https?:\/\//i.test(data.socialUrl) ? (
                <a href={data.socialUrl} target="_blank" rel="noopener noreferrer" className={link}>{data.socialUrl}</a>
              ) : data.socialUrl}
            </Row>
            <Row label="İş saatları"><span className="tabular-nums">{hours}</span></Row>
          </dl>
        </section>

        <section className="flex flex-col gap-6">
          {hasLocation && (
            <div className="overflow-hidden rounded-lg border border-[#ececed]">
              <LocationPickerMap lat={data.latitude} lng={data.longitude} height="260px" disabled />
            </div>
          )}
          <div>
            <h2 className="mb-2 text-sm font-semibold text-[#14234b]">Paket endirimləri</h2>
            {data.discounts.length > 0 ? (
              <ul className="divide-y divide-[#eef1f4]">
                {data.discounts.map((d) => (
                  <li key={d.packageId} className="flex items-center justify-between py-2.5 text-sm">
                    <PlanBadge id={d.packageId} name={packages?.find((p) => p.id === d.packageId)?.name ?? `Paket #${d.packageId}`} />
                    <span className="font-medium tabular-nums text-[#14234b]">{d.discountPercent}%</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="py-2.5 text-sm text-[#476c8c]">Endirim təyin edilməyib</p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
