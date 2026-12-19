"use client";

import { StatusBadge } from '@/components/ui/status-badge'
import { AdminDataTable } from '@/components/ui/admin-data-table'
import { useEffect, useState } from "react";
import Link from "next/link";
import { PrimaryGymSkeleton } from "../customer-skeletons";
import { Check, Loader2, MapPin } from "lucide-react";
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
  usePrimaryGymOptions,
} from "@/lib/query/use-gym-membership";
import { cn } from "@/lib/utils";
import { ListSearch } from "@/components/ui/list-toolbar";
import { TablePagination } from "@/components/ui/table-pagination";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/components/gyms/wizard/wizard-ui";
import {
  formatMembershipDate,
  formatMembershipEndDate,
} from "@/lib/membership/policy";
import { DAYS, type PrimaryGymStatus } from "@/lib/types/membership";
import { Notice, membershipError } from "@/components/gyms/membership/shared";
import styles from "@/components/gyms/membership/membership.module.css";

function sourceLabel(source: string, c: MembershipCopy) {
  const labels: Record<string, string> = {
    FIRST_QR: c.sourceQr,
    SUBSCRIPTION_SCREEN: c.sourceScreen,
    ADMIN: c.sourceAdmin,
    POST_PAYMENT: c.sourcePayment,
    SUGGESTED: c.sourceSuggested,
  };
  return labels[source] ?? "—";
}
function reasonLabel(reason: string | null, c: MembershipCopy) {
  const labels: Record<string, string> = {
    SWITCH: c.reasonOther,
    CHANGE: c.reasonChanged,
    GYM_HOME_DISABLED: c.reasonDisabled,
    UPGRADE_NOT_IN_PACKAGE: c.reasonUpgrade,
    SUBSCRIPTION_ENDED: c.reasonEnded,
    REFUND: c.reasonRefund,
  };
  return reason ? labels[reason] ?? c.reasonChanged : c.ongoing;
}

/** Source label; for admin changes also who did it (name and id, linked to their admin page). */
function SourceCell({ row, c }: { row: { source: string; selectedBy?: number | null; selectedByName?: string | null }; c: MembershipCopy }) {
  if (!row.selectedBy) return <>{sourceLabel(row.source, c)}</>;
  return (
    <Link href={`/admins/${row.selectedBy}`} title={sourceLabel(row.source, c)} className="group flex min-w-0 flex-col leading-5">
      <span className="truncate font-medium text-[#14234b] capitalize group-hover:text-[#0e7c8c] group-hover:underline">
        {row.selectedByName || sourceLabel(row.source, c)}
      </span>
      <span className="text-[12px] text-[#64748b] tabular-nums">ID {row.selectedBy}</span>
    </Link>
  );
}

const PAGE_SIZE = 8;

function ChangePrimaryDialog({ userId, current, onClose }: { userId: string; current: PrimaryGymStatus; onClose: () => void }) {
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
  const gyms = usePrimaryGymOptions(current.subscriptionId, query, page, PAGE_SIZE);
  const options = (gyms.data?.items ?? []).filter((g) => Number(g.gymId) !== current.gymId);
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
    <Dialog open onOpenChange={(open) => { if (!open && !change.isPending) onClose(); }}>
      <DialogContent className="gap-0 overflow-hidden rounded-[12px] p-0 sm:max-w-[760px]" showCloseButton={!change.isPending}>
        <DialogHeader className="gap-1 border-b border-[#eef1f4] px-5 pt-5 pb-4 text-left">
          <DialogTitle className="text-[16px] font-semibold text-[#14234b]">{current.gymId ? c.changePrimary : c.selectPrimary}</DialogTitle>
          <DialogDescription className="text-[12.5px] leading-5 text-[#64748b]">{c.pickerHelp}</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-3 px-5 py-4">
          <ListSearch value={search} onChange={setSearch} placeholder={c.searchGym} />
          {current.gymId ? (
            <p className="text-[12.5px] text-[#64748b]">
              {c.primary}: <span className="font-medium text-[#14234b]">{current.gymName}</span>
            </p>
          ) : null}

          <div role="radiogroup" aria-label={c.searchGym} className="flex max-h-[360px] min-h-[200px] flex-col gap-1.5 overflow-y-auto">
            {gyms.isPending ? (
              Array.from({ length: 4 }, (_, i) => <div key={i} className="h-[60px] shrink-0 animate-pulse rounded-[6px] bg-[#f6f8fa]" />)
            ) : gyms.isError ? (
              <Notice tone="error">
                {c.failed}
                <button type="button" className={`${styles.link} ml-2`} onClick={() => gyms.refetch()}>{c.retry}</button>
              </Notice>
            ) : options.length ? (
              options.map((g) => {
                const id = Number(g.gymId);
                const on = gymId === id;
                return (
                  <button
                    key={g.gymId}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    disabled={change.isPending}
                    onClick={() => { setGymId(id); setError(null); }}
                    className={cn(
                      "flex shrink-0 cursor-pointer items-center gap-3 rounded-[6px] border px-3 py-2.5 text-left transition-colors",
                      on ? "border-[#00b4cc] bg-[#00b4cc]/[0.06]" : "border-[#e6ebf0] hover:border-[#00b4cc]/60 hover:bg-[#f8fafc]",
                    )}
                  >
                    {g.coverImageUrl ? (
                      <img src={/^(https?:)?\//.test(g.coverImageUrl) ? g.coverImageUrl : `/api/v1/media/stream/${g.coverImageUrl}`} alt="" className="size-10 shrink-0 rounded-[6px] object-cover" />
                    ) : (
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-[6px] bg-[#eef3f6] text-[#476c8c]"><MapPin size={16} /></span>
                    )}
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-[13.5px] font-medium text-[#14234b]">{g.name}</span>
                      <span className="truncate text-[12px] text-[#64748b]">{[g.city, g.location].filter(Boolean).join(", ") || "—"}</span>
                    </span>
                    <span className={cn("flex size-5 shrink-0 items-center justify-center rounded-full border", on ? "border-[#00b4cc] bg-[#00b4cc] text-white" : "border-[#cbd5e1]")}>
                      {on ? <Check size={12} strokeWidth={3} /> : null}
                    </span>
                  </button>
                );
              })
            ) : (
              <div className="flex flex-1 items-center justify-center rounded-[6px] border border-dashed border-[#d6dde4] bg-[#fafbfc] text-[13px] text-[#64748b]">{c.noGyms}</div>
            )}
          </div>

          {(gyms.data?.total ?? 0) > PAGE_SIZE ? (
            <TablePagination total={gyms.data!.total} page={page} perPage={PAGE_SIZE} onChange={setPage} />
          ) : null}
          {error != null && <Notice tone="error">{membershipError(error, c)}</Notice>}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[#eef1f4] px-5 py-4">
          <button type="button" className={SECONDARY_BUTTON} disabled={change.isPending} onClick={onClose}>{c.cancel}</button>
          <button type="button" className={PRIMARY_BUTTON} disabled={!gymId || change.isPending} onClick={confirm}>
            {change.isPending ? <Loader2 size={16} className="animate-spin" /> : null}
            {c.confirmSelection}
          </button>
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
  if (primary.isPending) return <PrimaryGymSkeleton />;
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
            [c.source, <SourceCell key="src" row={data.history.find((h) => !h.endedAt) ?? { source: data.source ?? "" }} c={c} />],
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
            { id: "started", label: c.started, defaultWidth: 140, minWidth: 110, maxWidth: 200, render: (h) => <span className="tabular-nums">{formatMembershipDate(h.selectedAt)}</span> },
            {
              id: "ended",
              label: c.ended,
              defaultWidth: 140,
              minWidth: 110,
              maxWidth: 200,
              render: (h) => (h.endedAt ? <span className="tabular-nums">{formatMembershipDate(h.endedAt)}</span> : <span className="text-[#94a3b8]">—</span>),
            },
            { id: "source", label: c.source, defaultWidth: 220, minWidth: 140, maxWidth: 320, render: (h) => <SourceCell row={h} c={c} /> },
            {
              id: "status",
              label: c.status,
              defaultWidth: 200,
              minWidth: 140,
              maxWidth: 280,
              render: (h) => <StatusBadge tone={h.endedAt ? "neutral" : "success"}>{h.endedAt ? reasonLabel(h.endReason, c) : c.active}</StatusBadge>,
            },
          ]}
        />
      </div>

      {changing && <ChangePrimaryDialog userId={userId} current={data} onClose={() => setChanging(false)} />}
    </section>
  );
}
