"use client";

import { StatusBadge } from '@/components/ui/status-badge'
import { AdminDataTable } from '@/components/ui/admin-data-table'
import { useEffect, useState } from "react";
import Link from "next/link";
import { MapPin, Search } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAuthStore } from "@/lib/store/auth-store";
import { useI18nStore } from "@/lib/i18n";
import {
  membershipDays,
  useMembershipCopy,
  type MembershipCopy,
} from "@/lib/i18n/membership";
import {
  usePrimaryGym,
  useChangePrimaryGym,
} from "@/lib/query/use-gym-membership";
import { useAdminGymsQuery } from "@/modules/gyms/hooks/use-gyms-query";
import {
  formatMembershipDate,
  formatMembershipEndDate,
} from "@/lib/membership/policy";
import { DAYS, type PrimaryGymStatus } from "@/lib/types/membership";
import {
  Busy,
  Notice,
  membershipError,
} from "@/components/gyms/membership/shared";
import styles from "@/components/gyms/membership/membership.module.css";

function sourceLabel(source: string, c: MembershipCopy) {
  const labels = {
    FIRST_QR: c.sourceQr,
    SUBSCRIPTION_SCREEN: c.sourceScreen,
    ADMIN: c.sourceAdmin,
  };
  return labels[source as keyof typeof labels] ?? source;
}
function reasonLabel(reason: string | null, c: MembershipCopy) {
  if (!reason) return c.active;
  return (
    {
      SWITCH: c.reasonOther,
      CHANGE: c.reasonChanged,
      GYM_HOME_DISABLED: c.reasonDisabled,
      UPGRADE_NOT_IN_PACKAGE: c.reasonDisabled,
    }[reason] ?? reason
  );
}
function ChangePrimaryDialog({
  userId,
  current,
  onClose,
}: {
  userId: string;
  current: PrimaryGymStatus;
  onClose: () => void;
}) {
  const c = useMembershipCopy();
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [gymId, setGymId] = useState<number | null>(null);
  const [error, setError] = useState<unknown>(null);
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);
  const gyms = useAdminGymsQuery({
    query,
    status: "ACTIVE",
    page,
    pageSize: 10,
    sort: "name_asc",
  });
  const change = useChangePrimaryGym(userId, current.subscriptionId);
  const confirm = async () => {
    if (!gymId) return;
    try {
      await change.mutateAsync(gymId);
      toast.success(c.selectionSaved);
      onClose();
    } catch (e) {
      setError(e);
    }
  };
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !change.isPending) onClose();
      }}
    >
      <DialogContent
        className={`${styles.dialog} sm:max-w-[600px]`}
        showCloseButton={!change.isPending}
      >
        <DialogHeader>
          <DialogTitle>
            {current.gymId ? c.changePrimary : c.selectPrimary}
          </DialogTitle>
          <DialogDescription>{c.noPrimaryHelp}</DialogDescription>
        </DialogHeader>
        <div className={styles.modalBody}>
          <label className={styles.inline}>
            <Search size={17} />
            <input
              className={styles.input}
              aria-label={c.searchGym}
              placeholder={c.searchGym}
              value={search}
              maxLength={100}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          {gyms.isPending ? (
            <Busy text={c.loading} />
          ) : gyms.isError ? (
            <Notice tone="error">
              {c.failed}
              <button className={styles.link} onClick={() => gyms.refetch()}>
                {c.retry}
              </button>
            </Notice>
          ) : (
            <>
              <div className={styles.results}>
                {gyms.data?.items
                  .filter(
                    (g) => g.id !== current.gymId,
                  )
                  .map((g) => (
                    <button
                      type="button"
                      className={styles.gymOption}
                      key={g.id}
                      aria-pressed={gymId === g.id}
                      disabled={change.isPending}
                      onClick={() => {
                        setGymId(g.id);
                        setError(null);
                      }}
                    >
                      <span className="font-semibold text-sm">{g.name}</span>
                      <span className={styles.muted}>{g.fullAddress}</span>
                    </button>
                  ))}
                {!gyms.data?.items.some(
                  (g) => g.id !== current.gymId,
                ) && <p className={styles.empty}>{c.noGyms}</p>}
              </div>
              <div className={styles.actions}>
                <button
                  type="button"
                  className={styles.secondary}
                  disabled={page <= 1 || gyms.isFetching}
                  onClick={() => setPage((p) => p - 1)}
                >
                  {c.previous}
                </button>
                <span className={styles.muted}>{page}</span>
                <button
                  type="button"
                  className={styles.secondary}
                  disabled={
                    page * 10 >= (gyms.data?.total ?? 0) || gyms.isFetching
                  }
                  onClick={() => setPage((p) => p + 1)}
                >
                  {c.next}
                </button>
              </div>
            </>
          )}
          {error != null && (
            <Notice tone="error">{membershipError(error, c)}</Notice>
          )}
          <div className={`${styles.actions} justify-end`}>
            <button
              type="button"
              className={styles.secondary}
              disabled={change.isPending}
              onClick={onClose}
            >
              {c.cancel}
            </button>
            <button
              type="button"
              className={styles.button}
              disabled={!gymId || change.isPending}
              onClick={confirm}
            >
              {change.isPending ? <Busy text={c.saving} /> : c.confirmSelection}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
const CARD = "flex flex-col gap-5 rounded-[12px] border border-[#ececed] bg-white p-4 sm:p-5";

function Usage({ title, used, limit, help }: { title: string; used: number; limit: number; help: string }) {
  const pct = limit ? Math.min(100, (used / limit) * 100) : 0;
  return (
    <div className="flex flex-col gap-2 rounded-[6px] border border-[#e6ebf0] p-3.5">
      <span className="text-[12.5px] text-[#64748b]">{title}</span>
      <span className="text-[20px] font-semibold leading-7 text-[#14234b] tabular-nums">
        {used}
        <span className="text-[13px] font-normal text-[#64748b]"> / {limit}</span>
      </span>
      <div
        className="h-1.5 w-full overflow-hidden rounded-full bg-[#eef3f6]"
        role="progressbar"
        aria-label={title}
        aria-valuenow={Math.min(used, limit)}
        aria-valuemax={limit}
        aria-valuemin={0}
        aria-valuetext={`${used} / ${limit}`}
      >
        <div className="h-full rounded-full bg-[#00b4cc] transition-[width] duration-500 ease-out" style={{ width: `${pct}%` }} />
      </div>
      <span className="text-[12px] leading-5 text-[#64748b]">{help}</span>
    </div>
  );
}

function Rows({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <dl className="divide-y divide-[#f1f5f9]">
      {rows.map(([label, value]) => (
        <div key={label} className="grid grid-cols-1 gap-1 py-3 first:pt-0 last:pb-0 sm:grid-cols-[180px_1fr] sm:gap-6">
          <dt className="text-[13px] text-[#64748b]">{label}</dt>
          <dd className="text-sm leading-6 text-[#0f172a]">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

const gymLink = (id: number, name: string | null) => (
  <Link href={`/gyms/${id}?tab=plans`} className="font-medium text-[#00808f] hover:underline">{name || `#${id}`}</Link>
);

/** Primary gym of the customer's current subscription; the tab passes the subscription it already loaded. */
export function PrimaryGymCard({ userId, subscriptionId, packageId }: { userId: string; subscriptionId?: number; packageId: number }) {
  const c = useMembershipCopy();
  const locale = useI18nStore((s) => s.locale);
  const role = useAuthStore((s) => s.user?.role)?.toUpperCase().replace(/^ROLE_/, "");
  const admin = role === "ADMIN";
  const primary = usePrimaryGym(userId, subscriptionId, packageId, admin);
  const [changing, setChanging] = useState(false);
  if (!admin || !subscriptionId) return null;
  if (primary.isPending) return <div className={CARD}><div className="h-40 animate-pulse rounded-[6px] bg-[#f6f8fa]" /></div>;
  if (primary.isError)
    return (
      <section className={CARD}>
        <h2 className="text-[15px] font-semibold text-[#14234b]">{c.primary}</h2>
        <Notice tone="error">
          {membershipError(primary.error, c)}
          <button type="button" className={`${styles.link} ml-2`} onClick={() => primary.refetch()}>{c.retry}</button>
        </Notice>
      </section>
    );
  const data = primary.data;
  return (
    <section className={CARD}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="text-[15px] font-semibold text-[#14234b]">{c.primary}</h2>
          <StatusBadge tone={data.gymId ? "success" : "neutral"}>{data.gymId ? c.active : c.noPrimary}</StatusBadge>
        </div>
        <div className="flex items-center gap-2">
          {!data.canChange ? <span className="text-[12px] text-[#b45309]">{c.changeLocked}</span> : null}
          <button type="button" className="fn-control" disabled={!data.canChange} onClick={() => setChanging(true)}>
            <MapPin size={14} />
            <span>{data.gymId ? c.changePrimary : c.selectPrimary}</span>
          </button>
        </div>
      </div>

      {data.gymId ? (
        <Rows
          rows={[
            [c.gym, gymLink(data.gymId, data.gymName)],
            [c.selected, formatMembershipDate(data.selectedAt)],
            [c.source, sourceLabel(data.source ?? "", c)],
            [c.currentCycle, `${formatMembershipDate(data.cycle.start)} – ${formatMembershipEndDate(data.cycle.end)}`],
            ...(data.accessibleHours.length
              ? [[c.hours, data.accessibleHours
                  .map((w) => `${w.days.map((d) => membershipDays[locale][DAYS.indexOf(d)]).join(", ")} · ${w.start.slice(0, 5)}–${w.end.slice(0, 5)}`)
                  .join("; ")] as [string, React.ReactNode]]
              : []),
          ]}
        />
      ) : (
        <p className="text-[13px] leading-5 text-[#64748b]">{c.noPrimaryHelp}</p>
      )}

      <div className={data.gymId ? "grid gap-3 sm:grid-cols-2" : "grid gap-3"}>
        {data.gymId ? <Usage title={c.primaryUsed} used={data.primaryVisits} limit={data.primaryLimit} help={c.settlement} /> : null}
        <Usage title={c.generalUsed} used={data.generalVisits} limit={data.generalLimit} help={c.generalHelp} />
      </div>

      <div className="flex flex-col gap-3 border-t border-[#f1f5f9] pt-4">
        <h3 className="text-[13.5px] font-semibold text-[#14234b]">{c.history}</h3>
        <AdminDataTable
          fixed
          storageKey="customer-primary-gym-history-v1"
          rows={data.history}
          getRowId={(h) => h.id}
          emptyTitle={c.noHistory}
          columns={[
            { id: "gym", label: c.gym, defaultWidth: 240, minWidth: 160, maxWidth: 360, render: (h) => gymLink(h.gymId, h.gymName) },
            {
              id: "period",
              label: c.period,
              defaultWidth: 220,
              minWidth: 160,
              maxWidth: 300,
              render: (h) => <span className="tabular-nums">{formatMembershipDate(h.selectedAt)} – {h.endedAt ? formatMembershipDate(h.endedAt) : ""}</span>,
            },
            { id: "source", label: c.source, defaultWidth: 180, minWidth: 120, maxWidth: 260, render: (h) => sourceLabel(h.source, c) },
            {
              id: "reason",
              label: c.reason,
              defaultWidth: 180,
              minWidth: 120,
              maxWidth: 260,
              render: (h) => h.endReason ? reasonLabel(h.endReason, c) : <StatusBadge tone="success">{c.active}</StatusBadge>,
            },
          ]}
        />
      </div>

      {changing && <ChangePrimaryDialog userId={userId} current={data} onClose={() => setChanging(false)} />}
    </section>
  );
}
