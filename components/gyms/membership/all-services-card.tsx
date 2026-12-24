"use client";
import { useState } from "react";
import { FIELD } from "@/components/gyms/wizard/wizard-ui";
import { useCategoryOfferingsCopy } from "@/lib/i18n/category-offerings";
import { ALL_SERVICES_ID, canEnter, categoryPriceKey, cleanMoney, tierName, withCategoryPrice } from "@/lib/membership/policy";
import type { PolicyDraft } from "@/lib/types/membership";
import { cn } from "@/lib/utils";

/** One price for every zone at once, and the packages whose customers are offered it at the QR scan. */
export function AllServicesCard({
  draft,
  savedCategoryPrice,
  disabled,
  onChange,
}: {
  draft: PolicyDraft;
  savedCategoryPrice: (categoryId: number, packageId: number) => string;
  disabled: boolean;
  onChange: (update: (prev: PolicyDraft) => PolicyDraft) => void;
}) {
  const copy = useCategoryOfferingsCopy();
  const priceOf = (packageId: number) =>
    draft.categoryPrices?.[categoryPriceKey(ALL_SERVICES_ID, packageId)] ?? savedCategoryPrice(ALL_SERVICES_ID, packageId);
  const available = draft.packages.filter((p) => canEnter(draft.packages, p.tier));
  const picked = available.filter((p) => priceOf(p.packageId) !== "").map((p) => p.packageId);
  const price = picked.length ? priceOf(picked[0]) : "";
  // The price is stored per package, so emptying one side would forget the other while it is being retyped.
  const [last, setLast] = useState<{ price: string; picked: number[] }>({ price: "", picked: [] });

  const apply = (nextPrice: string, nextPicked: number[]) => {
    if (price) setLast({ price, picked });
    onChange((prev) =>
      prev.packages.reduce(
        (d, p) =>
          withCategoryPrice(
            d,
            categoryPriceKey(ALL_SERVICES_ID, p.packageId),
            nextPicked.includes(p.packageId) ? nextPrice : "",
            savedCategoryPrice(ALL_SERVICES_ID, p.packageId),
          ),
        prev,
      ),
    );
  };
  const typePrice = (raw: string) => {
    const remembered = last.picked.filter((id) => available.some((p) => p.packageId === id));
    apply(cleanMoney(raw), picked.length ? picked : remembered.length ? remembered : available.map((p) => p.packageId));
  };
  const toggle = (id: number) =>
    apply(price || last.price, picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]);

  return (
    <section aria-labelledby="all-services-heading" className="flex flex-col gap-4 rounded-[10px] border border-[#e6ebf0] p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 id="all-services-heading" className="text-[15px] font-semibold text-[#14234b]">{copy.allServices}</h3>
          <p className="mt-1 text-[13px] text-[#476c8c]">{copy.allServicesHint}</p>
        </div>
        <span className={cn("shrink-0 rounded-[4px] px-2.5 py-1 text-[12px] font-medium", price ? "bg-[#e9f6ee] text-[#2f7a4b]" : "bg-[#f1f5f9] text-[#64748b]")}>
          {price ? copy.visible : copy.hidden}
        </span>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-medium text-[#476c8c]">{copy.allServicesPrice}</span>
          <span className="relative">
            <input
              inputMode="decimal"
              value={price}
              disabled={disabled || available.length === 0}
              placeholder="—"
              onChange={(e) => typePrice(e.target.value)}
              className={cn(FIELD, "h-10 pr-12 tabular-nums")}
            />
            <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[12px] font-semibold text-[#94a3b8]">AZN</span>
          </span>
          <span className="text-[12px] text-[#64748b]">{copy.allServicesEmpty}</span>
        </label>
        <div role="group" aria-label={copy.allServicesPackages} className="flex flex-col gap-1.5">
          <span className="text-[13px] font-medium text-[#476c8c]">{copy.allServicesPackages}</span>
          <div className="flex min-h-10 flex-wrap items-center gap-2">
            {available.map((p) => {
              const on = picked.includes(p.packageId);
              return (
                <button
                  key={p.packageId}
                  type="button"
                  aria-pressed={on}
                  disabled={disabled || !(price || last.price)}
                  onClick={() => toggle(p.packageId)}
                  className={cn(
                    "h-8 cursor-pointer rounded-[6px] border px-3 text-[13px] font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-[#00b4cc]/20 disabled:cursor-not-allowed disabled:opacity-60",
                    on ? "border-[#bfeef3] bg-[#e0f8fa] text-[#14234b]" : "border-[#e6ebf0] bg-white text-[#64748b] hover:border-[#c9d3dc]",
                  )}
                >
                  {tierName(p.tier)}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
