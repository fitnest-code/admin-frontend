"use client";
import { useEffect, useMemo, useState } from "react";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { useMembershipCopy } from "@/lib/i18n/membership";
import {
  useGymSubscriptionsAdmin,
  useGymWorkHours,
} from "@/lib/query/gym-query";
import { useSubscriptionPackages } from "@/lib/query/use-subscription-packages";
import {
  useMembershipPolicy,
  useSaveMembership,
} from "@/lib/query/use-gym-membership";
import {
  ALL_SERVICES_ID,
  disabledPackageIds,
  fromDraft,
  importLegacy,
  tierName,
  toDraft,
  validatePolicy,
} from "@/lib/membership/policy";
import type {
  MembershipPolicy,
  PolicyDraft,
  NotificationTexts,
} from "@/lib/types/membership";
import { useMembershipEditorState } from "@/lib/membership/editor-state";
import { ApiError } from "@/lib/api/client";
import { Busy, Notice, issueText, membershipError } from "./shared";
import { TimeRulesEditor } from "./time-rules-editor";
import { CategoryEditor } from "./category-editor";
import { PricesTable } from "./prices-table";
import { AllServicesCard } from "./all-services-card";
import { useGymCategoryChips } from "../category-offerings/use-gym-category-chips";
import { useCategoryOfferingsCopy } from "@/lib/i18n/category-offerings";
import {
  useCategoryPricesMany,
  useSaveCategoryPrice,
} from "@/lib/query/use-gym-category-offerings";
import { DisablePrimaryDialog } from "./disable-primary-dialog";
import styles from "./membership.module.css";
import { StepFooter } from "@/components/gyms/wizard/wizard-ui";
import { UnsavedChangesDialog } from "./unsaved-changes-dialog";

export function MembershipPolicyEditor({
  gymId,
  gymName,
  onWorkHours,
}: {
  gymId: number;
  gymName: string;
  onWorkHours: () => void;
}) {
  const c = useMembershipCopy();
  const policy = useMembershipPolicy(gymId);
  const legacy = useGymSubscriptionsAdmin(gymId);
  const directory = useSubscriptionPackages();
  const hours = useGymWorkHours(gymId);
  const save = useSaveMembership(gymId);
  const offeringsCopy = useCategoryOfferingsCopy();
  const categories = useGymCategoryChips(gymId);
  const subIds = categories.chips
    .filter((chip) => chip.role === "SUB")
    .map((chip) => chip.categoryId);
  // "All services" exists only where there is more than one zone to combine.
  const hasZones = categories.chips.length > 1;
  const pricedIds = hasZones ? [...subIds, ALL_SERVICES_ID] : subIds;
  const prices = useCategoryPricesMany(gymId, pricedIds);
  const saveCategoryPrice = useSaveCategoryPrice(gymId);
  const busy = save.isPending || saveCategoryPrice.isPending;
  // Rows come newest first, so the first one of a package is its current price.
  const savedCategoryPrice = (categoryId: number, packageId: number) => {
    const row = prices[pricedIds.indexOf(categoryId)]?.data?.find(
      (p) => p.packageId === packageId,
    );
    return row?.singlePrice == null ? "" : String(row.singlePrice);
  };
  const [draft, setDraft] = useState<PolicyDraft | null>(null);
  const [baseline, setBaseline] = useState<MembershipPolicy | null>(null);
  const [initialSignature, setInitialSignature] = useState("");
  const [attempted, setAttempted] = useState(false);
  const [review, setReview] = useState(false);
  const [serverError, setServerError] = useState<unknown>(null);
  const initial = useMemo(
    () =>
      policy.data
        ? toDraft(policy.data)
        : policy.data === null && directory.data && legacy.data
          ? importLegacy(directory.data, legacy.data.subscriptions ?? [])
          : null,
    [policy.data, directory.data, legacy.data],
  );
  useEffect(() => {
    if (!draft && initial) {
      const saved = useMembershipEditorState.getState().drafts[gymId];
      setDraft(saved?.draft ?? initial);
      setBaseline(saved ? saved.baseline : (policy.data ?? null));
      setInitialSignature(saved?.signature ?? JSON.stringify(initial));
      if (saved && saved.baseline?.version !== policy.data?.version)
        setServerError(
          new ApiError("POLICY_CHANGED", 409, {
            error: { code: "POLICY_CHANGED" },
          }),
        );
    }
  }, [initial, draft, policy.data, gymId]);
  const dirty = !!draft && JSON.stringify(draft) !== initialSignature;
  useEffect(() => {
    useMembershipEditorState.getState().setDirtyGymId(dirty ? gymId : null);
    return () => useMembershipEditorState.getState().setDirtyGymId(null);
  }, [dirty, gymId, draft]);
  useEffect(() => {
    if (draft)
      useMembershipEditorState
        .getState()
        .setDraft(
          gymId,
          dirty ? { draft, baseline, signature: initialSignature } : null,
        );
  }, [draft, baseline, initialSignature, dirty, gymId]);
  useEffect(() => {
    if (!dirty) return;
    const beforeUnload = (e: BeforeUnloadEvent) => {
      if (useMembershipEditorState.getState().dirtyGymId !== gymId) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", beforeUnload);
    const stopNavigation = (e: MouseEvent) => {
      const target = e.target;
      const link = target instanceof Element ? target.closest("a[href]") : null;
      if (
        link &&
        !e.metaKey &&
        !e.ctrlKey &&
        !link.getAttribute("href")?.startsWith("#")
      ) {
        e.preventDefault();
        e.stopPropagation();
        const href = link.getAttribute("href");
        if (href)
          useMembershipEditorState
            .getState()
            .requestDiscard(() => window.location.assign(href));
      }
    };
    document.addEventListener("click", stopNavigation, true);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      document.removeEventListener("click", stopNavigation, true);
    };
  }, [dirty, gymId]);
  const issues = draft ? validatePolicy(draft, hours.data ?? undefined) : [];
  const affected = draft ? disabledPackageIds(baseline, fromDraft(draft)) : [];
  const update = (
    next: PolicyDraft | ((prev: PolicyDraft) => PolicyDraft),
  ) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const resolved = typeof next === "function" ? next(prev) : next;
      return resolved;
    });
    setServerError(null);
  };
  const persist = async (notify = false, texts?: NotificationTexts) => {
    if (!draft) return;
    setServerError(null);
    try {
      const data = await save.mutateAsync({
        policy: fromDraft(draft),
        notifySubscribers: notify,
        ...(notify && texts ? { notification: texts } : {}),
      });
      const next = toDraft(data);
      const { categoryPrices } = draft;
      // Still "unsaved" until the category prices below are stored too.
      setDraft({ ...next, categoryPrices });
      setBaseline(data);
      setInitialSignature(JSON.stringify(next));
      for (const [key, price] of Object.entries(categoryPrices ?? {})) {
        const [categoryId, packageId] = key.split(":").map(Number);
        await saveCategoryPrice.mutateAsync({
          categoryId,
          body: { packageId, singlePrice: price === "" ? null : Number(price), unlimitedPrice: null },
        });
      }
      setDraft(next);
      setAttempted(false);
      setReview(false);
      toast.success(c.saved);
    } catch (e) {
      setServerError(e);
    }
  };
  const requestSave = () => {
    setAttempted(true);
    if (issues.length) {
      toast.error(c.fixValidation);
      const unique = [
        ...new Set(issues.map((issue) => issueText(issue.code, c))),
      ];
      for (const msg of unique.slice(0, 4)) toast.error(msg);
      if (unique.length > 4)
        toast.error(`+${unique.length - 4}`);
      return;
    }
    if (affected.length) setReview(true);
    else void persist();
  };
  const reloadSaved = async () => {
    const fresh = await policy.refetch();
    if (!fresh.isError) {
      useMembershipEditorState.getState().setDraft(gymId, null);
      setDraft(null);
      setAttempted(false);
      setServerError(null);
    }
  };
  const reload = () => {
    if (dirty)
      useMembershipEditorState
        .getState()
        .requestDiscard(() => void reloadSaved());
    else void reloadSaved();
  };
  const conflict =
    serverError instanceof ApiError && serverError.status === 409;
  if (
    !gymId ||
    policy.isPending ||
    (policy.data === null && (directory.isPending || legacy.isPending))
  )
    return (
      <div className={styles.root}>
        <div className={styles.skeleton} />
        <Busy text={c.loading} />
      </div>
    );
  if (
    policy.isError ||
    (policy.data === null && (directory.isError || legacy.isError))
  )
    return (
      <div className={styles.root}>
        <Notice tone="error">{c.failed}</Notice>
        <button
          className={styles.secondary}
          onClick={() => {
            policy.refetch();
            directory.refetch();
            legacy.refetch();
          }}
        >
          {c.retry}
        </button>
      </div>
    );
  if (!draft)
    return (
      <div className={styles.root}>
        <Notice tone="warning">{initial ? c.loading : c.mapping}</Notice>
      </div>
    );
  return (
    <div className={styles.root}>
      <UnsavedChangesDialog />
      {policy.data === null && <Notice>{c.newPolicy}</Notice>}
      <section className={styles.panel} aria-labelledby="prices-heading">
        <div className={styles.heading}>
          <div>
            <h2 id="prices-heading" className={styles.title}>
              {c.pricesTitle}
            </h2>
            <p className={styles.subtitle}>{c.pricesSubtitle}</p>
          </div>
          <span className={styles.pill}>
            <Check size={13} />
            {draft.packages.filter((p) => p.included).length} / 4
          </span>
        </div>
        {categories.isLoading || prices.some((q) => q.isLoading) ? (
          <Busy text={c.loading} />
        ) : categories.isError || prices.some((q) => q.isError) ? (
          <Notice tone="error">{c.failed}</Notice>
        ) : categories.chips.length === 0 ? (
          <Notice tone="warning">{offeringsCopy.emptyCategories}</Notice>
        ) : (
          <div className="flex flex-col gap-4">
            <PricesTable
              draft={draft}
              chips={categories.chips}
              savedCategoryPrice={savedCategoryPrice}
              disabled={busy}
              onChange={update}
            />
            {hasZones ? (
              <AllServicesCard
                draft={draft}
                savedCategoryPrice={savedCategoryPrice}
                disabled={busy}
                onChange={update}
              />
            ) : null}
          </div>
        )}
        <p className={styles.hint}>
          {c.inheritance} {c.settlement}
        </p>
      </section>
      <TimeRulesEditor
        draft={draft}
        hours={hours.data ?? undefined}
        onChange={update}
        onWorkHours={onWorkHours}
        disabled={busy}
      />
      {draft.packages.some((p) => p.included) ? (
        <CategoryEditor
          draft={draft}
          onChange={update}
          disabled={busy}
        />
      ) : null}
      {attempted && issues.length > 0 && (
        <Notice tone="error">
          <ul className={styles.validation}>
            {issues.map((issue, i) => (
              <li key={i}>
                {issue.tier && `${tierName(issue.tier)}: `}
                {issueText(issue.code, c)}
                {issue.index != null && ` (${issue.index + 1})`}
              </li>
            ))}
          </ul>
        </Notice>
      )}
      {hours.isError && draft.timeRulesEnabled && (
        <Notice tone="warning">
          {c.errorHours}
          <button
            type="button"
            className={`${styles.link} ml-2`}
            onClick={() => hours.refetch()}
          >
            {c.retry}
          </button>
        </Notice>
      )}
      {serverError != null && !review && (
        <Notice tone="error">
          {membershipError(serverError, c)}
          {conflict && (
            <button
              type="button"
              className={`${styles.link} ml-2`}
              onClick={reload}
            >
              {c.reload}
            </button>
          )}
        </Notice>
      )}
      <StepFooter
        resetLabel={c.cancel}
        nextLabel={c.save}
        busy={busy}
        idle={(!dirty && policy.data !== null) || conflict}
        resetIdle={!dirty}
        onNext={requestSave}
        onReset={() =>
          useMembershipEditorState.getState().requestDiscard(() => {
            setDraft(initial);
            setInitialSignature(JSON.stringify(initial));
            setBaseline(policy.data ?? null);
            setAttempted(false);
            setServerError(null);
          })
        }
      />
      {review && (
        <DisablePrimaryDialog
          key={gymId}
          gymId={gymId}
          gymName={gymName}
          affectedIds={affected}
          open={review}
          pending={busy}
          error={serverError ? membershipError(serverError, c) : null}
          onClose={() => {
            setReview(false);
            if (!conflict) setServerError(null);
          }}
          onConfirm={(notify, texts) => void persist(notify, texts)}
        />
      )}
    </div>
  );
}
