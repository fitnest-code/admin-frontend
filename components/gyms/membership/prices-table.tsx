"use client";
import { AdminDataTable, type AdminDataTableColumn } from "@/components/ui/admin-data-table";
import { PlanBadge } from "@/components/subscriptions/plan-face";
import { useCategoryOfferingsCopy } from "@/lib/i18n/category-offerings";
import { useMembershipCopy } from "@/lib/i18n/membership";
import { categoryPriceKey, cleanMoney, tierName, withEntryPrice, withMonthlyPrice } from "@/lib/membership/policy";
import type { PackageDraft, PolicyDraft } from "@/lib/types/membership";
import type { GymCategoryChip } from "@/lib/types/category-offerings";
import offerings from "../category-offerings/category-offerings.module.css";
import styles from "./membership.module.css";

type PriceRow = { id: string; name: string; badge?: string; sub?: boolean; categoryId?: number; monthly?: boolean };

/** Every price of a gym: the primary gym's month, then one entry per category. An empty cell means "not sold". */
export function PricesTable({
  draft,
  chips,
  savedCategoryPrice,
  disabled,
  onChange,
}: {
  draft: PolicyDraft;
  chips: GymCategoryChip[];
  savedCategoryPrice: (categoryId: number, packageId: number) => string;
  disabled: boolean;
  onChange: (update: (prev: PolicyDraft) => PolicyDraft) => void;
}) {
  const c = useMembershipCopy();
  const copy = useCategoryOfferingsCopy();
  const mains = chips.filter((chip) => chip.role === "MAIN");
  const rows: PriceRow[] = [
    { id: "monthly", name: c.monthly, monthly: true },
    // The main category's price is the gym's own one, so several main categories share a row.
    ...(mains.length ? [{ id: "main", name: mains.map((m) => m.name).join(", "), badge: copy.main }] : []),
    ...chips
      .filter((chip) => chip.role === "SUB")
      .map((chip) => ({ id: String(chip.categoryId), name: chip.name, badge: copy.sub, sub: true, categoryId: chip.categoryId })),
  ];

  const value = (row: PriceRow, p: PackageDraft) => {
    if (row.monthly) return p.primaryEnabled ? p.primaryMonthlyPrice : "";
    if (row.categoryId == null) return p.included ? p.entryPrice : "";
    return draft.categoryPrices?.[categoryPriceKey(row.categoryId, p.packageId)] ?? savedCategoryPrice(row.categoryId, p.packageId);
  };

  const change = (row: PriceRow, p: PackageDraft, raw: string) => {
    const next = cleanMoney(raw);
    onChange((prev) => {
      if (row.categoryId != null) {
        const key = categoryPriceKey(row.categoryId, p.packageId);
        const { [key]: _old, ...rest } = prev.categoryPrices ?? {};
        const edited = next === savedCategoryPrice(row.categoryId, p.packageId) ? rest : { ...rest, [key]: next };
        return { ...prev, categoryPrices: Object.keys(edited).length ? edited : undefined };
      }
      const apply = row.monthly ? withMonthlyPrice : withEntryPrice;
      return { ...prev, packages: prev.packages.map((x) => (x.tier === p.tier ? apply(x, next) : x)) };
    });
  };

  const columns: AdminDataTableColumn<PriceRow>[] = [
    {
      id: "category",
      label: copy.category,
      defaultWidth: 220,
      minWidth: 160,
      maxWidth: 360,
      render: (row) => (
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate">{row.name}</span>
          {row.badge ? <span className={`${offerings.badge} ${row.sub ? offerings.badgeSub : ""}`}>{row.badge}</span> : null}
        </span>
      ),
    },
    ...draft.packages.map((p) => ({
      id: `pkg-${p.packageId}`,
      label: `${tierName(p.tier)} · AZN`,
      header: <PlanBadge id={p.packageId} name={tierName(p.tier)} />,
      defaultWidth: 170,
      minWidth: 130,
      maxWidth: 220,
      render: (row: PriceRow) => (
        <label className={styles.price}>
          <input
            aria-label={`${row.name} ${tierName(p.tier)}`}
            inputMode="decimal"
            placeholder="—"
            disabled={disabled}
            value={value(row, p)}
            onChange={(e) => change(row, p, e.target.value)}
          />
          <span>AZN</span>
        </label>
      ),
    })),
  ];

  return <AdminDataTable fixed storageKey="gym-prices-v1" rows={rows} getRowId={(row) => row.id} columns={columns} />;
}
