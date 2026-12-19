"use client";
import { Plus, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { SWITCH_CLASS } from "@/components/ui/status-switch";
import { TimeField } from "@/components/ui/time-field";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { SubscriptionBadge } from "@/components/ui/subscription-badge";
import {
  DAYS,
  type Day,
  type PolicyDraft,
  type Tier,
  type WorkingHours,
} from "@/lib/types/membership";
import {
  dayHasWork,
  editorWindows,
  formatWorkHoursHint,
  isCompleteWindow,
  nextEmptyWindow,
  setPackageWindows,
  tierName,
  windowFitsWorkHours,
  type PackageAccessWindow,
} from "@/lib/membership/policy";
import { membershipDays, useMembershipCopy } from "@/lib/i18n/membership";
import { useI18nStore } from "@/lib/i18n";
import { Notice } from "./shared";
import styles from "./membership.module.css";

const ICON_BUTTON =
  "flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-[4px] text-[#64748b] transition-colors hover:bg-[#f0f3f6] hover:text-[#14234b] disabled:cursor-not-allowed disabled:opacity-40";
const ICON_TEXT_BUTTON = cn(ICON_BUTTON, "w-auto gap-1.5 px-2.5 text-[13px] font-medium");

export function TimeRulesEditor({
  draft,
  hours,
  onChange,
  onWorkHours,
  disabled,
}: {
  draft: PolicyDraft;
  hours?: WorkingHours;
  onChange: (next: PolicyDraft | ((prev: PolicyDraft) => PolicyDraft)) => void;
  onWorkHours: () => void;
  disabled: boolean;
}) {
  const c = useMembershipCopy();
  const locale = useI18nStore((s) => s.locale);
  const dayLabels = membershipDays[locale];
  const included = draft.packages.filter((p) => p.included);
  const byTier = editorWindows(draft);
  const workHint = hours ? formatWorkHoursHint(hours, dayLabels) : "";

  const write = (tier: Tier, windows: PackageAccessWindow[]) =>
    onChange((prev) => setPackageWindows(prev, tier, windows));

  const rejectOutside = () => toast.error(c.errorCoverage);

  const tryPatchWindow = (
    tier: Tier,
    index: number,
    patch: Partial<PackageAccessWindow>,
  ) => {
    const next = { ...byTier[tier][index], ...patch };
    if (hours && isCompleteWindow(next) && !windowFitsWorkHours(next, hours)) {
      rejectOutside();
      return;
    }
    const windows = byTier[tier].map((w, i) =>
      i === index ? next : w,
    );
    write(tier, windows);
  };

  const addRange = (tier: Tier, windows: PackageAccessWindow[]) => {
    if (!hours) {
      toast.error(c.errorHours);
      onWorkHours();
      return;
    }
    const created = nextEmptyWindow(windows, hours);
    if (!created) {
      toast.error(c.errorHours);
      onWorkHours();
      return;
    }
    write(tier, [...windows, created]);
  };

  const toggleDay = (
    tier: Tier,
    index: number,
    day: Day,
    current: PackageAccessWindow,
  ) => {
    const enabling = !current.days.includes(day);
    if (enabling && hours && !dayHasWork(hours, day)) {
      toast.error(c.errorDayClosed);
      return;
    }
    const days = DAYS.filter((x) =>
      x === day ? enabling : current.days.includes(x),
    ) as Day[];
    tryPatchWindow(tier, index, { days });
  };

  return (
    <section className={styles.panel} aria-labelledby="time-rules-heading">
      <div className={styles.heading}>
        <div>
          <h2 id="time-rules-heading" className={styles.title}>
            {c.timeTitle}
          </h2>
          <p className={styles.subtitle}>{c.timeSubtitle}</p>
        </div>
        <label className={styles.inline}>
          <span className={styles.muted}>{c.enableTime}</span>
          <Switch
            className={SWITCH_CLASS}
            aria-label={c.enableTime}
            checked={draft.timeRulesEnabled}
            disabled={disabled}
            onCheckedChange={(value) =>
              onChange((prev) => ({ ...prev, timeRulesEnabled: value }))
            }
          />
        </label>
      </div>
      {!draft.timeRulesEnabled ? (
        <Notice>{c.timeOff}</Notice>
      ) : (
        <div className={styles.packageHours}>
          {!included.length && (
            <Notice tone="warning">{c.errorIncluded}</Notice>
          )}
          {!hours ? (
            <Notice tone="warning">
              {c.errorHours}{" "}
              <button type="button" className={styles.link} onClick={onWorkHours}>
                {c.workHours}
              </button>
            </Notice>
          ) : (
            <Notice>
              {c.workHoursBound}
              {workHint ? ` ${workHint}` : ""}
            </Notice>
          )}
          {included.map((pkg) => {
            const windows = byTier[pkg.tier] ?? [];
            return (
              <div key={pkg.tier} className={styles.packageBlock}>
                <div className={styles.packageBlockHead}>
                  <SubscriptionBadge type={tierName(pkg.tier)} />
                  <button
                    type="button"
                    className={ICON_TEXT_BUTTON}
                    disabled={disabled || !hours}
                    onClick={() => addRange(pkg.tier, windows)}
                  >
                    <Plus size={15} />
                    {c.addRange}
                  </button>
                </div>
                {!windows.length ? (
                  <p className={styles.emptyHint}>{c.noPackageHours}</p>
                ) : (
                  <ul className="divide-y divide-[#eef1f4] overflow-hidden rounded-[6px] border border-[#e6ebf0]">
                    {windows.map((w, index) => {
                      const outside =
                        !!hours &&
                        isCompleteWindow(w) &&
                        !windowFitsWorkHours(w, hours);
                      return (
                        <li
                          key={`${pkg.tier}-${index}`}
                          aria-label={`${tierName(pkg.tier)} ${index + 1}`}
                          data-invalid={outside || undefined}
                          className={cn(
                            "flex flex-col gap-2 px-4 py-3 animate-in fade-in duration-200 motion-reduce:animate-none",
                            outside && "bg-[#e5484d]/[0.04]",
                          )}
                        >
                          <div className="flex flex-wrap items-center gap-3">
                            <div className="flex flex-wrap gap-1.5" role="group">
                              {DAYS.map((day, d) => {
                                const closed = !!hours && !dayHasWork(hours, day);
                                const on = w.days.includes(day);
                                return (
                                  <button
                                    type="button"
                                    key={day}
                                    aria-label={`${day} ${pkg.tier} ${index + 1}`}
                                    aria-pressed={on}
                                    disabled={disabled || (closed && !on)}
                                    title={closed ? c.errorDayClosed : undefined}
                                    onClick={() => toggleDay(pkg.tier, index, day, w)}
                                    className={cn(
                                      "h-9 min-w-11 cursor-pointer rounded-[4px] border px-2 text-[13px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-35",
                                      on
                                        ? "border-[#00b4cc] bg-[#00b4cc] text-white hover:bg-[#00a3b9]"
                                        : "border-[#dfe5eb] bg-white text-[#476c8c] hover:border-[#00b4cc]/60 hover:text-[#14234b]",
                                    )}
                                  >
                                    {dayLabels[d]}
                                  </button>
                                );
                              })}
                            </div>
                            <div className={cn("flex items-center gap-2 sm:ml-auto", disabled && "pointer-events-none opacity-60")}>
                              <TimeField
                                aria-label={`${c.start} ${pkg.tier} ${index + 1}`}
                                value={w.start}
                                invalid={outside}
                                onChange={(start) => tryPatchWindow(pkg.tier, index, { start })}
                              />
                              <span className="text-[#94a3b8]">–</span>
                              <TimeField
                                aria-label={`${c.end} ${pkg.tier} ${index + 1}`}
                                value={w.end}
                                invalid={outside}
                                onChange={(end) => tryPatchWindow(pkg.tier, index, { end })}
                              />
                              <button
                                type="button"
                                className={ICON_BUTTON}
                                aria-label={`${c.remove} ${pkg.tier} ${index + 1}`}
                                disabled={disabled}
                                onClick={() => write(pkg.tier, windows.filter((_, i) => i !== index))}
                              >
                                <X size={16} />
                              </button>
                            </div>
                          </div>
                          {outside ? (
                            <p role="alert" className="text-[12px] font-medium text-[#c62a2f]">{c.errorCoverage}</p>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            );
          })}
          <button type="button" onClick={onWorkHours} className={styles.link}>
            {c.workHours}
          </button>
        </div>
      )}
    </section>
  );
}
