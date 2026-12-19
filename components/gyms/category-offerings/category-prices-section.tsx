"use client";

import { useState } from "react";
import { toast } from "sonner";
import { AdminDataTable, type AdminDataTableColumn } from "@/components/ui/admin-data-table";
import { PlanBadge } from "@/components/subscriptions/plan-face";
import { StepFooter } from "@/components/gyms/wizard/wizard-ui";
import { ApiError } from "@/lib/api/client";
import { useCategoryOfferingsCopy } from "@/lib/i18n/category-offerings";
import {
  useCategoryPricesMany,
  useSaveCategoryPriceAny,
} from "@/lib/query/use-gym-category-offerings";
import type { GymCategoryChip } from "@/lib/types/category-offerings";
import { monthStartIso } from "@/lib/types/category-offerings";
import { useGymCategoryChips } from "./use-gym-category-chips";
import styles from "./category-offerings.module.css";

function money(n: number | null | undefined) {
  if (n == null || Number.isNaN(n)) return "";
  return String(n);
}

function parseMoney(raw: string): number | null {
  const t = raw.trim().replace(",", ".");
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
}

export type IncludedPackage = { id: number; name: string };

export function CategoryPricesSection({
  gymId,
  includedPackages = [],
}: {
  gymId: number;
  /** The policy's included packages; empty = no editable packages yet. */
  includedPackages?: IncludedPackage[];
}) {
  const copy = useCategoryOfferingsCopy();
  const { chips, isLoading, isError, hasSubs } = useGymCategoryChips(gymId);
  const rows = chips.filter((c) => c.role === "SUB" || chips.length > 1);
  const subIds = rows.filter((c) => c.role === "SUB").map((c) => c.categoryId);
  const priceQueries = useCategoryPricesMany(gymId, subIds);
  const save = useSaveCategoryPriceAny(gymId);
  // Edited cells only, keyed "categoryId:packageId"; everything else shows the saved price.
  const [draft, setDraft] = useState<Record<string, string>>({});

  const saved = (categoryId: number, packageId: number) => {
    const rowsOf = priceQueries[subIds.indexOf(categoryId)]?.data ?? [];
    return money(rowsOf.find((p) => Number(p.packageId) === packageId)?.singlePrice);
  };
  const changed = Object.entries(draft).filter(([key, value]) => {
    const [cat, pkg] = key.split(":").map(Number);
    return value.trim() !== saved(cat, pkg);
  });
  const dirty = changed.length > 0;

  const onSave = async () => {
    for (const [, raw] of changed) {
      const n = parseMoney(raw);
      if ((raw.trim() && n == null) || (n != null && n < 0)) return toast.error(copy.saveFailed);
    }
    try {
      for (const [key, raw] of changed) {
        const [categoryId, packageId] = key.split(":").map(Number);
        await save.mutateAsync({
          categoryId,
          body: { packageId, singlePrice: parseMoney(raw), unlimitedPrice: null, effectiveFrom: monthStartIso() },
        });
      }
      setDraft({});
      toast.success(copy.saved);
    } catch (e) {
      toast.error(e instanceof ApiError && e.message ? e.message : copy.saveFailed);
    }
  };

  // Dual-main / multi-offer gyms still need the section; MAIN rows stay view-only.
  const showSection = hasSubs || chips.filter((c) => c.role === "MAIN").length > 1;
  if (!isLoading && !isError && !showSection) return null;

  const columns: AdminDataTableColumn<GymCategoryChip>[] = [
    {
      id: "category",
      label: copy.category,
      defaultWidth: 220,
      minWidth: 160,
      maxWidth: 360,
      flex: true,
      render: (chip) => (
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate">{chip.name}</span>
          <span className={`${styles.badge} ${chip.role === "SUB" ? styles.badgeSub : ""}`}>
            {chip.role === "SUB" ? copy.sub : copy.main}
          </span>
        </span>
      ),
    },
    ...includedPackages.map((pkg) => ({
      id: `pkg-${pkg.id}`,
      label: `${pkg.name} · AZN`,
      header: <PlanBadge id={pkg.id} name={pkg.name} />,
      defaultWidth: 180,
      minWidth: 140,
      maxWidth: 220,
      render: (chip: GymCategoryChip) => {
        if (chip.role !== "SUB") return <span className={styles.muted} title={copy.mainPriceRowHint}>—</span>;
        const key = `${chip.categoryId}:${pkg.id}`;
        return (
          <label className={styles.price}>
            <input
              inputMode="decimal"
              aria-label={`${chip.name} ${pkg.name}`}
              disabled={save.isPending}
              value={draft[key] ?? saved(chip.categoryId, Number(pkg.id))}
              placeholder="0.00"
              onChange={(e) => setDraft((prev) => ({ ...prev, [key]: e.target.value }))}
            />
            <span>AZN</span>
          </label>
        );
      },
    })),
  ];

  return (
    <section className={styles.root}>
      <div className={styles.panel}>
        <div className={styles.heading}>
          <div>
            <h2 className={styles.title}>{copy.pricesTitle}</h2>
            <p className={styles.subtitle}>{copy.pricesSubtitle}</p>
          </div>
        </div>
        {isLoading ? (
          <div className={styles.busy}>{copy.loading}</div>
        ) : isError ? (
          <div className={styles.busy}>{copy.failed}</div>
        ) : !hasSubs ? (
          <p className={styles.muted}>{copy.pricesMainOnlyHint}</p>
        ) : includedPackages.length === 0 ? (
          <p className={styles.muted}>{copy.noIncludedPackages}</p>
        ) : (
          <AdminDataTable fixed storageKey="gym-category-prices-v1" rows={rows} getRowId={(c) => c.categoryId} columns={columns} />
        )}
        {hasSubs && includedPackages.length > 0 ? (
          <StepFooter
            resetLabel={copy.cancel}
            nextLabel={copy.save}
            onReset={() => setDraft({})}
            onNext={() => void onSave()}
            busy={save.isPending}
            idle={!dirty}
            resetIdle={!dirty}
          />
        ) : null}
      </div>
    </section>
  );
}
