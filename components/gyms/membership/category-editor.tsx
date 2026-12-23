"use client";
import { useEffect, useMemo, useState } from "react";
import { Check, PencilLine, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { FIELD, PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/components/gyms/wizard/wizard-ui";
import { SubscriptionBadge } from "@/components/ui/subscription-badge";
import { IconPicker } from "@/components/subscriptions/icon-picker";
import { SERVICE_ICONS, ServiceIcon, isCustomIcon, serviceIcon } from "@/components/subscriptions/plan-face";
import { iconToPngFile } from "@/lib/icon-to-file";
import { useCreateSupportedService, useSupportedServicesByNames, useSupportedServicesPage, useUpdateSupportedService } from "@/lib/query/gym-query";
import { cn } from "@/lib/utils";
import { foldSearch } from "@/lib/search";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { ListSearch } from "@/components/ui/list-toolbar";
import { TablePagination } from "@/components/ui/table-pagination";
import { useMembershipCopy } from "@/lib/i18n/membership";
import { TIERS, type PolicyDraft, type Tier } from "@/lib/types/membership";
import { tierName } from "@/lib/membership/policy";
import styles from "./membership.module.css";

function sameName(a: string, b: string) {
  return a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase();
}

const iconSrc = (stored?: string) =>
  !stored ? undefined : /^(https?:|blob:|\/)/.test(stored) ? stored : `/api/v1/media/stream/${stored}`;

/**
 * Services per package, in the create-gym wizard's design: tick a card to include it, "Yeni xidmət" adds one with an icon.
 * Services are shared by all gyms (catalog keeps one row per name), so an edit applies everywhere.
 */
export function CategoryEditor({
  draft,
  onChange,
  disabled,
}: {
  draft: PolicyDraft;
  onChange: (draft: PolicyDraft) => void;
  disabled: boolean;
}) {
  const c = useMembershipCopy();
  const create = useCreateSupportedService();
  const edit = useUpdateSupportedService();
  const includedTiers = useMemo(
    () => TIERS.filter((t) => draft.packages.some((p) => p.tier === t && p.included)),
    [draft.packages],
  );
  const [tier, setTier] = useState<Tier>(includedTiers[0] ?? "BRONZE");
  // The open panel: a new service, or an existing one (id when it is this gym's service row).
  const [creating, setCreating] = useState<null | { mode: "new" } | { mode: "edit"; name: string; id?: number; icon?: string }>(null);
  const [name, setName] = useState("");
  const [icon, setIcon] = useState<string | undefined>();
  const [iconFile, setIconFile] = useState<File | null>(null);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(12);
  useEffect(() => {
    if (!includedTiers.includes(tier) && includedTiers[0]) setTier(includedTiers[0]);
  }, [includedTiers, tier]);

  const categories = draft.packages.find((p) => p.tier === tier)?.categories ?? [];
  const debounced = useDebouncedValue(query.trim());
  const pageQuery = useSupportedServicesPage({ page, size: perPage, search: debounced });
  const total = pageQuery.data?.total ?? 0;
  // Every name on any package, so a service ticked in another package still counts as known.
  const policyNames = useMemo(
    () => [...new Set(draft.packages.flatMap((p) => p.categories))],
    [draft.packages],
  );
  const rows = useSupportedServicesByNames(policyNames);
  const toCard = (s: { name: string; id: number; iconImageUrl?: string; iconUrl?: string }) => ({
    name: s.name,
    icon: iconSrc(s.iconImageUrl || s.iconUrl),
    own: false,
    id: s.id as number | undefined,
  });
  // Same folding as the server's names lookup (case, Azerbaijani letters, spaces).
  const byName = new Map((rows.data ?? []).map((s) => [foldSearch(s.name), toCard(s)]));
  // Selected package picks on top; a name with no service row (older free-text one) still shows, with a remove button.
  const selectedCards = categories.map(
    (n) => byName.get(foldSearch(n)) ?? { name: n, icon: undefined as string | undefined, own: !rows.isFetching, id: undefined as number | undefined },
  );
  const pageCards = (pageQuery.data?.items ?? []).map(toCard);
  const found = pageCards;
  const knownNames = [...selectedCards, ...pageCards].map((s) => s.name);
  const update = (next: string[]) =>
    onChange({
      ...draft,
      packages: draft.packages.map((p) => (p.tier === tier ? { ...p, categories: next } : p)),
    });
  const toggle = (n: string) =>
    update(categories.some((v) => sameName(v, n)) ? categories.filter((v) => !sameName(v, n)) : [...categories, n]);

  const has = (n: string) => categories.some((v) => sameName(v, n));
  // Packages switched off for this gym keep their services, so they can be copied from too.
  const sources = draft.packages.filter((p) => p.tier !== tier && p.categories.length);

  const renameEverywhere = (from: string, to: string) =>
    onChange({
      ...draft,
      packages: draft.packages.map((p) => ({ ...p, categories: p.categories.map((v) => (sameName(v, from) ? to : v)) })),
    });
  const openEdit = (svc: { name: string; id?: number; icon?: string }) => {
    setName(svc.name);
    setIcon(svc.icon);
    setIconFile(null);
    setCreating({ mode: "edit", name: svc.name, id: svc.id, icon: svc.icon });
  };

  const close = () => {
    setCreating(null);
    setName("");
    setIcon(undefined);
    setIconFile(null);
  };
  const confirm = async () => {
    const trimmed = name.trim();
    if (!trimmed || !creating) return;
    const before = creating.mode === "edit" ? creating : null;
    if (knownNames.some((n) => sameName(n, trimmed) && !(before && sameName(before.name, n)))) {
      toast.error(c.errorCategory);
      return;
    }
    // Unchanged icon on an existing service: send none, the stored one stays.
    const iconChanged = !before || icon !== before.icon;
    // Gym services store an image: a built-in (or automatic) icon is drawn into a PNG, as in the wizard.
    let file: File | undefined;
    if (iconChanged || !before?.id) {
      try {
        file = iconFile && isCustomIcon(icon)
          ? iconFile
          : await iconToPngFile(icon && SERVICE_ICONS[icon] ? SERVICE_ICONS[icon].icon : serviceIcon(trimmed));
      } catch {
        toast.error("İkon hazırlanmadı, başqa ikon seçin");
        return;
      }
    }
    try {
      if (before?.id) await edit.mutateAsync({ id: before.id, payload: { name: trimmed }, icon: file });
      // A new service, or an old name on the policy that has no service row yet: create the row.
      else await create.mutateAsync({ payload: { name: trimmed }, icon: file });
    } catch {
      toast.error(before ? "Xidmət yenilənmədi" : "Xidmət yaradılmadı");
      return;
    }
    if (before) {
      if (before.name !== trimmed) renameEverywhere(before.name, trimmed);
    } else update([...categories, trimmed]);
    close();
  };

  const renderCard = (svc: { name: string; icon?: string; own: boolean; id?: number }) => {
    const on = categories.some((v) => sameName(v, svc.name));
    return (
      <div
        key={svc.name}
        role="checkbox"
        aria-checked={on}
        aria-disabled={disabled}
        tabIndex={disabled ? -1 : 0}
        onClick={() => !disabled && toggle(svc.name)}
        onKeyDown={(e) => {
          if (!disabled && (e.key === " " || e.key === "Enter")) {
            e.preventDefault();
            toggle(svc.name);
          }
        }}
        className={cn(
          "group flex h-10 cursor-pointer items-center gap-2.5 rounded-[6px] border px-3 text-[13.5px] font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-[#00b4cc]/20",
          on ? "border-[#00b4cc] bg-[#00b4cc]/[0.06] text-[#14234b]" : "border-[#e6ebf0] bg-white text-[#476c8c] hover:border-[#c9d3dc]",
          disabled && "cursor-not-allowed opacity-60",
        )}
      >
        <span className={cn("flex size-[18px] shrink-0 items-center justify-center rounded-[4px] border transition-colors", on ? "border-[#00b4cc] bg-[#00b4cc] text-white" : "border-[#c9d3dc] bg-white")}>
          {on && <Check size={12} strokeWidth={3} />}
        </span>
        <ServiceIcon text={svc.name} picked={svc.icon} size={20} className="rounded-[4px]" />
        <span className="min-w-0 flex-1 truncate" title={svc.name}>{svc.name}</span>
        {(
          <button
            type="button"
            disabled={disabled}
            onClick={(e) => {
              e.stopPropagation();
              openEdit(svc);
            }}
            title={c.edit}
            aria-label={`${c.edit}: ${svc.name}`}
            className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-[4px] text-[#94a3b8] opacity-0 transition-[opacity,colors] group-hover:opacity-100 group-focus-within:opacity-100 hover:bg-[#f0f3f6] hover:text-[#14234b] focus-visible:opacity-100"
          >
            <PencilLine size={14} />
          </button>
        )}
      </div>
    );
  };

  return (
    <section className={styles.panel} aria-labelledby="category-heading">
      <div className={styles.heading}>
        <div>
          <h2 id="category-heading" className={styles.title}>{c.servicesTitle}</h2>
          <p className={styles.subtitle}>{tierName(tier)}. {c.servicesSubtitle}</p>
        </div>
        <span className={styles.pill} aria-live="polite">
          <Check size={13} />
          {categories.length} / {total} seçilib
        </span>
      </div>
      <div className={styles.tabs} role="tablist" aria-label={c.package}>
        {includedTiers.map((t) => (
          <button
            type="button"
            key={t}
            role="tab"
            aria-selected={t === tier}
            onClick={() => setTier(t)}
            className={cn(
              "cursor-pointer rounded-[5px] transition-[opacity,box-shadow] duration-200",
              t === tier ? "opacity-100 ring-2 ring-[#00b4cc]/40 ring-offset-2" : "opacity-45 hover:opacity-80",
            )}
          >
            <SubscriptionBadge type={tierName(t)} />
          </button>
        ))}
      </div>
      <div className="mt-5 flex flex-col gap-5">
      <section aria-label="Seçilmiş xidmətlər" className="rounded-[6px] border border-[#00b4cc]/30 bg-[#00b4cc]/[0.04] p-4">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h3 className="text-[13px] font-semibold text-[#14234b]">
            {tierName(tier)} paketinə daxil olan xidmətlər <span className="font-normal text-[#64748b]">({categories.length})</span>
          </h3>
        </div>
        {selectedCards.length ? (
          <ul className="flex flex-wrap gap-2">
            {selectedCards.map((svc) => (
              <li
                key={svc.name}
                className="inline-flex h-9 max-w-full items-center gap-2 rounded-[4px] border border-[#00b4cc]/40 bg-white pl-2.5 pr-1 text-[13px] font-medium text-[#14234b] animate-in fade-in duration-200 motion-reduce:animate-none"
              >
                <ServiceIcon text={svc.name} picked={svc.icon} size={18} className="rounded-[4px]" />
                <span className="max-w-[260px] truncate" title={svc.name}>{svc.name}</span>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => toggle(svc.name)}
                  aria-label={`${c.remove}: ${svc.name}`}
                  title="Paketdən çıxar"
                  className="flex size-7 cursor-pointer items-center justify-center rounded-[4px] text-[#94a3b8] transition-colors hover:bg-[#fef2f2] hover:text-[#c62a2f] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <X size={14} />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[13px] text-[#64748b]">Hələ xidmət seçilməyib. Aşağıdakı siyahıdan seçin.</p>
        )}
      </section>
      {sources.length ? (
        <section aria-label="Digər paketlərin xidmətləri" className="flex flex-col gap-2">
          <h3 className="text-[13px] font-semibold text-[#14234b]">Digər paketlərin xidmətləri</h3>
          {sources.map((p) => {
            const missing = p.categories.filter((n) => !has(n));
            return (
              <div key={p.tier} className="rounded-[6px] border border-[#e6ebf0] bg-white p-3">
                <div className="mb-2.5 flex flex-wrap items-center gap-2.5">
                  <SubscriptionBadge type={tierName(p.tier)} />
                  <span className="text-[13px] text-[#64748b]">
                    {p.categories.length} xidmət{p.included ? "" : " · bu zalda aktiv deyil"}
                  </span>
                  <button
                    type="button"
                    disabled={disabled || !missing.length}
                    onClick={() => update([...categories, ...missing])}
                    className={cn(SECONDARY_BUTTON, "ml-auto disabled:cursor-not-allowed disabled:opacity-50")}
                  >
                    {missing.length ? `Hamısını ${tierName(tier)} paketinə köçür (${missing.length})` : "Hamısı əlavə olunub"}
                  </button>
                </div>
                <ul className="flex flex-wrap gap-2">
                  {p.categories.map((n) => (
                    <li key={n} className="max-w-full">
                      <button
                        type="button"
                        disabled={disabled || has(n)}
                        onClick={() => toggle(n)}
                        aria-label={has(n) ? `${n}: əlavə olunub` : `${n}: ${tierName(tier)} paketinə əlavə et`}
                        className="inline-flex h-9 max-w-full cursor-pointer items-center gap-2 rounded-[4px] border border-[#e6ebf0] bg-white px-2.5 text-[13px] font-medium text-[#14234b] transition-colors hover:border-[#00b4cc] disabled:cursor-default disabled:border-transparent disabled:bg-[#f0f3f6] disabled:text-[#64748b]"
                      >
                        <ServiceIcon text={n} picked={byName.get(foldSearch(n))?.icon} size={18} className="rounded-[4px]" />
                        <span className="max-w-[260px] truncate" title={n}>{n}</span>
                        {has(n) ? <Check size={14} className="text-[#00b4cc]" /> : <Plus size={14} className="text-[#476c8c]" />}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </section>
      ) : null}
      <div className="flex flex-col gap-3">
        <h3 className="text-[13px] font-semibold text-[#14234b]">Bütün xidmətlər</h3>
        <ListSearch value={query} onChange={(v) => { setQuery(v); setPage(1); }} placeholder="Xidmət axtar" />
      </div>
      {debounced && !pageQuery.isFetching && !found.length ? (
        <p className="rounded-[6px] border border-dashed border-[#dfe5eb] bg-[#fafbfc] px-4 py-4 text-[13px] text-[#64748b]">
          “{debounced}” adlı xidmət yoxdur. Aşağıdakı “Yeni xidmət” ilə əlavə edin.
        </p>
      ) : null}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {pageCards.map(renderCard)}

        {creating ? (
          <div className="flex flex-col gap-3 rounded-[6px] border border-[#00b4cc] bg-white p-3 sm:col-span-2 lg:col-span-3 animate-in fade-in duration-200">
            <div className="flex gap-2">
              <IconPicker
                text={name}
                value={icon}
                onChange={setIcon}
                onFile={async (file) => {
                  setIconFile(file);
                  return URL.createObjectURL(file);
                }}
                large
              />
              <input
                autoFocus
                value={name}
                maxLength={100}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void confirm();
                  } else if (e.key === "Escape") close();
                }}
                placeholder="Yeni xidmətin adı (məs: Sauna)"
                aria-label={creating.mode === "edit" ? `${c.edit}: ${creating.name}` : "Yeni xidmətin adı"}
                className={cn(FIELD, "h-10")}
              />
            </div>
            {creating.mode === "edit" ? (
              <p className="-mt-1 text-[12px] font-medium text-[#14234b]">
                {c.edit}: {creating.name}. <span className="font-normal text-[#b45309]">Ad və ikon bu xidməti seçən bütün zallarda dəyişəcək.</span>
              </p>
            ) : null}
            <p className="-mt-1 text-[12px] text-[#64748b]">Soldakı ikona klikləyib ikon seçin və ya öz ikonunuzu yükləyin. Seçməsəniz, ad üzrə avtomatik seçilir.</p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={close} className={cn(SECONDARY_BUTTON, "min-w-[110px]")}>{c.cancel}</button>
              <button type="button" onClick={() => void confirm()} disabled={!name.trim() || create.isPending || edit.isPending} className={cn(PRIMARY_BUTTON, "min-w-[110px] disabled:opacity-50")}>{creating.mode === "edit" ? c.save : "Əlavə et"}</button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              setName(query.trim());
              setCreating({ mode: "new" });
            }}
            className="flex h-10 cursor-pointer items-center justify-center gap-2 rounded-[6px] border border-dashed border-[#c9d3dc] bg-[#fafbfc] text-[13px] font-medium text-[#476c8c] transition-colors hover:border-[#00b4cc] hover:text-[#00b4cc] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus size={16} /> Yeni xidmət
          </button>
        )}
      </div>
      <TablePagination total={total} page={page} perPage={perPage} perPageOptions={[12, 24, 48, 96]} onChange={setPage} onPerPageChange={(n) => { setPerPage(n); setPage(1); }} />
      </div>
    </section>
  );
}
