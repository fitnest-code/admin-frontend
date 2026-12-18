"use client";
import { useEffect, useMemo, useState } from "react";
import { Plus, X } from "lucide-react";
import { PRIMARY_BUTTON } from "@/components/gyms/wizard/wizard-ui";
import { SubscriptionBadge } from "@/components/ui/subscription-badge";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useMembershipCopy } from "@/lib/i18n/membership";
import { TIERS, type PolicyDraft, type Tier } from "@/lib/types/membership";
import { tierName } from "@/lib/membership/policy";
import styles from "./membership.module.css";

function sameName(a: string, b: string) {
  return a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase();
}

export function CategoryEditor({
  draft,
  onChange,
  suggestions,
  disabled,
}: {
  draft: PolicyDraft;
  onChange: (draft: PolicyDraft) => void;
  suggestions: string[];
  disabled: boolean;
}) {
  const c = useMembershipCopy();
  const includedTiers = useMemo(
    () =>
      TIERS.filter((t) => draft.packages.some((p) => p.tier === t && p.included)),
    [draft.packages],
  );
  const [tier, setTier] = useState<Tier>(includedTiers[0] ?? "BRONZE");
  const [editing, setEditing] = useState<number | "new" | null>(null);
  const [name, setName] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  // Inline rename: index of the chip being edited and its text.
  const [renaming, setRenaming] = useState<{ index: number; value: string } | null>(null);
  const commitRename = () => {
    if (!renaming) return;
    const value = renaming.value.trim();
    const duplicate = categories.some((v, i) => i !== renaming.index && sameName(v, value));
    if (value && !duplicate && value !== categories[renaming.index]) {
      update(categories.map((v, i) => (i === renaming.index ? value : v)));
    }
    setRenaming(null);
  };
  useEffect(() => {
    if (!includedTiers.includes(tier) && includedTiers[0]) {
      setTier(includedTiers[0]);
    }
  }, [includedTiers, tier]);
  const categories =
    draft.packages.find((p) => p.tier === tier)?.categories ?? [];
  const available = suggestions.filter(
    (s) => !categories.some((c) => sameName(c, s)),
  );
  const update = (next: string[]) =>
    onChange({
      ...draft,
      packages: draft.packages.map((p) =>
        p.tier === tier ? { ...p, categories: next } : p,
      ),
    });
  const custom = name.trim();
  const customDuplicate =
    !!custom &&
    (categories.some(
      (value, i) => i !== editing && sameName(value, custom),
    ) ||
      selected.some((s) => sameName(s, custom)));
  const canSave =
    editing === "new"
      ? (selected.length > 0 || !!custom) && !customDuplicate
      : !!custom && !customDuplicate;
  const openNew = () => {
    setName("");
    setSelected([]);
    setEditing("new");
  };
  const toggleSuggestion = (suggestion: string) => {
    setSelected((prev) =>
      prev.some((s) => sameName(s, suggestion))
        ? prev.filter((s) => !sameName(s, suggestion))
        : [...prev, suggestion],
    );
  };
  const confirm = () => {
    if (!canSave) return;
    if (editing === "new") {
      const next = [...categories];
      for (const s of selected) {
        if (!next.some((c) => sameName(c, s))) next.push(s);
      }
      if (custom && !next.some((c) => sameName(c, custom))) next.push(custom);
      update(next);
    } else if (typeof editing === "number") {
      update(categories.map((v, i) => (i === editing ? custom : v)));
    }
    setEditing(null);
    setSelected([]);
  };
  return (
    <section className={styles.panel} aria-labelledby="category-heading">
      <div className={styles.heading}>
        <div>
          <h2 id="category-heading" className={styles.title}>
            {c.servicesTitle}
          </h2>
          <p className={styles.subtitle}>
            {tierName(tier)}. {c.servicesSubtitle}
          </p>
        </div>
        <button
          type="button"
          className={PRIMARY_BUTTON}
          disabled={disabled}
          onClick={openNew}
        >
          <Plus size={15} />
          {c.addService}
        </button>
      </div>
      <div className={styles.tabs} role="tablist" aria-label={c.package}>
        {includedTiers.map((t) => (
          <button
            type="button"
            key={t}
            role="tab"
            aria-selected={t === tier}
            onClick={() => { setTier(t); setRenaming(null); }}
            className={cn(
              "cursor-pointer rounded-[5px] transition-[opacity,box-shadow] duration-200",
              t === tier ? "opacity-100 ring-2 ring-[#00b4cc]/40 ring-offset-2" : "opacity-45 hover:opacity-80",
            )}
          >
            <SubscriptionBadge type={tierName(t)} />
          </button>
        ))}
      </div>
      <div className={styles.chips}>
        {categories.map((category, i) => (
          <div
            key={`${category}-${i}`}
            className="inline-flex h-9 items-center gap-1 rounded-[6px] border border-[#e6ebf0] bg-[#f8fafc] pl-3 pr-1 text-[13px] text-[#14234b] animate-in fade-in zoom-in-95 duration-200 motion-reduce:animate-none"
          >
            {renaming?.index === i ? (
              <input
                autoFocus
                aria-label={`${c.edit}: ${category}`}
                value={renaming.value}
                maxLength={100}
                size={Math.max(renaming.value.length, 4)}
                onChange={(e) => setRenaming({ index: i, value: e.target.value })}
                onBlur={commitRename}
                onKeyDown={(e) => {
                  if (e.key === "Enter") { e.preventDefault(); commitRename(); }
                  if (e.key === "Escape") setRenaming(null);
                }}
                className="min-w-0 bg-transparent outline-none"
              />
            ) : (
              <span
                role="button"
                tabIndex={disabled ? -1 : 0}
                title={c.edit}
                onClick={() => !disabled && setRenaming({ index: i, value: category })}
                onKeyDown={(e) => { if (!disabled && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); setRenaming({ index: i, value: category }); } }}
                className={cn(!disabled && "cursor-text")}
              >
                {category}
              </span>
            )}
            <button
              type="button"
              aria-label={`${c.remove}: ${category}`}
              disabled={disabled}
              className="flex size-7 cursor-pointer items-center justify-center rounded-[4px] text-[#94a3b8] transition-colors hover:bg-[#fef2f2] hover:text-[#c62a2f] disabled:cursor-not-allowed disabled:opacity-40"
              onClick={() =>
                update(categories.filter((_, index) => index !== i))
              }
            >
              <X size={14} />
            </button>
          </div>
        ))}
        {!categories.length && <p className={styles.muted}>{c.noServices}</p>}
      </div>
      <Dialog
        open={editing !== null}
        onOpenChange={(open) => {
          if (!open) {
            setEditing(null);
            setSelected([]);
          }
        }}
      >
        <DialogContent className={styles.dialog}>
          <DialogHeader>
            <DialogTitle>
              {editing === "new" ? c.addService : c.edit}
            </DialogTitle>
            <DialogDescription>
              {tierName(tier)}. {c.servicesSubtitle}
            </DialogDescription>
          </DialogHeader>
          <form
            className={styles.spaced}
            onSubmit={(e) => {
              e.preventDefault();
              confirm();
            }}
          >
            <label className={styles.label}>
              {c.serviceName}
              <input
                className={styles.input}
                value={name}
                maxLength={100}
                autoFocus
                required={editing !== "new" || selected.length === 0}
                placeholder={
                  editing === "new" ? c.serviceOrSelect : undefined
                }
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            {customDuplicate && (
              <p className="text-sm text-red-600" role="alert">
                {c.errorCategory}
              </p>
            )}
            {editing === "new" && available.length > 0 && (
              <div>
                <p className={styles.muted}>{c.selectServices}</p>
                <div
                  className={styles.chips}
                  role="group"
                  aria-label={c.selectServices}
                >
                  {available.map((s) => {
                    const on = selected.some((v) => sameName(v, s));
                    return (
                      <button
                        type="button"
                        className={styles.tab}
                        key={s}
                        aria-pressed={on}
                        aria-selected={on}
                        onClick={() => toggleSuggestion(s)}
                      >
                        {s}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            <div className={`${styles.actions} justify-end`}>
              <button
                type="button"
                className={styles.secondary}
                onClick={() => {
                  setEditing(null);
                  setSelected([]);
                }}
              >
                {c.cancel}
              </button>
              <button className={styles.button} disabled={!canSave}>
                {c.save}
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </section>
  );
}
