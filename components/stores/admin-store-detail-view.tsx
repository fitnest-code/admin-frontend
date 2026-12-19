"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Pencil, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { useAdminStoreDetailQuery, useSetAdminStoreStatus } from "@/modules/stores";
import { StatusSwitch } from "@/components/ui/status-switch";
import { useSubscriptionPackages } from "@/lib/query/use-subscription-packages";
import { PlanBadge } from "@/components/subscriptions/plan-face";
import LocationPickerMap from "@/components/ui/location-picker-map";

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid h-12 grid-cols-[140px_1fr] items-center gap-4 text-sm">
      <dt className="text-[#476c8c]">{label}</dt>
      <dd className="min-w-0 truncate text-[#14234b]">{children || "—"}</dd>
    </div>
  );
}

const link = "text-[#007a85] hover:underline";

export function AdminStoreDetailView({ storeId }: { storeId: number }) {
  const router = useRouter();
  const { data, isLoading, isError, error } = useAdminStoreDetailQuery(storeId);
  const { data: packages } = useSubscriptionPackages();
  const setStatus = useSetAdminStoreStatus();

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
  const toggleStatus = () => {
    if (setStatus.isPending) return;
    setStatus.mutate(
      { id: storeId, status: active ? "INACTIVE" : "ACTIVE" },
      { onSuccess: () => toast.success("Status yeniləndi"), onError: () => toast.error("Status yenilənmədi") },
    );
  };
  const discounts = data.discounts.filter((d) => d.discountPercent > 0).sort((a, b) => a.packageId - b.packageId);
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
        </div>
        <div className="flex items-center gap-3">
          <StatusSwitch
            checked={active}
            onToggle={toggleStatus}
            busy={setStatus.isPending}
            label={active ? "Aktiv" : "Deaktiv"}
            ariaLabel={`Status: ${data.name}`}
            showLabel
          />
          <button type="button" onClick={() => router.push(`/stores/${storeId}/edit`)} className="fn-control">
            <Pencil />
            <span>Redaktə et</span>
          </button>
        </div>
      </header>

      <div className="grid gap-8 rounded-xl border border-[#ececed] bg-white p-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section className="flex flex-col gap-6">
          {data.coverImageUrl && (
            <div className="overflow-hidden rounded-lg border border-[#ececed]">
              {/* eslint-disable-next-line @next/next/no-img-element -- backend media stream URL */}
              <img src={data.coverImageUrl} alt={data.name} className="h-[260px] w-full object-cover" />
            </div>
          )}
          <div>
            <h2 className="mb-2 text-sm font-semibold text-[#14234b]">Əlaqə</h2>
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
          </div>
        </section>

        <section className="flex flex-col gap-6">
          {hasLocation && (
            <div className="overflow-hidden rounded-lg border border-[#ececed]">
              <LocationPickerMap lat={data.latitude} lng={data.longitude} height="260px" disabled />
            </div>
          )}
          <div>
            <h2 className="mb-2 text-sm font-semibold text-[#14234b]">Paket endirimləri</h2>
            {discounts.length > 0 ? (
              <ul className="divide-y divide-[#eef1f4]">
                {discounts.map((d) => (
                  <li key={d.packageId} className="flex h-12 items-center justify-between text-sm">
                    <PlanBadge className="min-w-[96px]" id={d.packageId} name={packages?.find((p) => p.id === d.packageId)?.name ?? `Paket #${d.packageId}`} />
                    <span className="font-medium tabular-nums text-[#14234b]">{d.discountPercent}%</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="flex h-12 items-center text-sm text-[#476c8c]">Endirim təyin edilməyib</p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
