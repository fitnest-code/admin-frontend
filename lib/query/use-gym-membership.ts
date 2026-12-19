"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, apiGet, apiPut } from "@/lib/api/client";
import { useI18nStore } from "@/lib/i18n";
import type {
  MembershipPolicy,
  PolicyUpdate,
  PrimaryGymStatus,
  SubscriberPage,
} from "@/lib/types/membership";

type HomeGymStatus = {
  homeGym: {
    gymId: number;
    name: string;
    selectedAt: string;
    endsAt: string | null;
    source: string;
  } | null;
  canChange: boolean;
  canSelect: boolean;
  homeVisitsThisPeriod: number;
  homeMonthlyLimit: number;
  standardVisits: { used: number; limit: number };
  periodEndsAt: string;
};
type HomeGymHistory = PrimaryGymStatus["history"];

export const membershipKey = (gymId: number) =>
  ["gym-membership-v4", gymId] as const;
export function useMembershipPolicy(gymId: number) {
  return useQuery({
    queryKey: membershipKey(gymId),
    enabled: gymId > 0,
    retry: false,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      try {
        return await apiGet<MembershipPolicy>(
          `/api/v4/admin/gyms/${gymId}/membership-policy`,
        );
      } catch (e) {
        if (e instanceof ApiError && e.status === 404) return null;
        throw e;
      }
    },
  });
}
export function useSaveMembership(gymId: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (update: PolicyUpdate) =>
      apiPut<MembershipPolicy>(
        `/api/v4/admin/gyms/${gymId}/membership-policy`,
        update,
      ),
    onSuccess: (data) => {
      client.setQueryData(membershipKey(gymId), data);
      client.invalidateQueries({ queryKey: ["primary-gym-v4"] });
      client.invalidateQueries({ queryKey: ["primary-subscribers-v4", gymId] });
    },
  });
}
export function usePrimarySubscribers(
  gymId: number,
  search: string,
  page: number,
  enabled: boolean,
  affectedIds: number[],
) {
  const locale = useI18nStore((s) => s.locale);
  return useQuery({
    queryKey: [
      "primary-subscribers-v4",
      gymId,
      search,
      [...affectedIds].sort().join(","),
      locale,
    ],
    enabled,
    retry: false,
    queryFn: async ({ signal }) => {
      const rows: SubscriberPage["content"] = [];
      let serverPage = 0;
      let total = 0;
      do {
        const result = await apiGet<SubscriberPage>(
          `/api/v4/admin/gyms/${gymId}/primary-subscribers`,
          { signal, params: { q: search, page: serverPage, size: 100 } },
        );
        rows.push(
          ...result.content.filter((s) => affectedIds.includes(s.packageId)),
        );
        total = result.total;
        serverPage++;
        if (!result.content.length) break;
      } while (serverPage * 100 < total);
      return [...new Map(rows.map((s) => [s.subscriptionId, s])).values()];
    },
    select: (rows) => ({
      content: rows.slice(page * 10, (page + 1) * 10),
      total: rows.length,
      page,
      size: 10,
    }),
  });
}
// QR check-in reads the v1 home-gym data, so the customer card must read and write the same.
const homeGymUrl = (subscriptionId: number) =>
  `/api/v1/admin/subscriptions/${subscriptionId}/home-gym`;
// The subscription comes from the caller (the tab already loaded it), so this is two parallel reads.
async function loadPrimaryGym(subscriptionId: number, packageId: number): Promise<PrimaryGymStatus> {
  const [status, history] = await Promise.all([
    apiGet<HomeGymStatus>(homeGymUrl(subscriptionId)),
    apiGet<HomeGymHistory>(`${homeGymUrl(subscriptionId)}/history`),
  ]);
  const gym = status.homeGym;
  // shortcut: the API sends only the period end, so the start can be off by days for 29-31 starts; add periodStart to the response if that matters.
  const start = new Date(status.periodEndsAt.slice(0, 10) + "T00:00:00Z");
  start.setUTCMonth(start.getUTCMonth() - 1);
  return {
    subscriptionId,
    packageId,
    cycle: { start: start.toISOString(), end: status.periodEndsAt },
    gymId: gym?.gymId ?? null,
    gymName: gym?.name ?? null,
    selectedAt: gym?.selectedAt ?? null,
    source: gym?.source ?? null,
    expiresAt: gym?.endsAt ?? null,
    primaryVisits: status.homeVisitsThisPeriod,
    primaryLimit: status.homeMonthlyLimit,
    generalVisits: status.standardVisits.used,
    generalLimit: status.standardVisits.limit,
    canChange: gym ? status.canChange : status.canSelect,
    accessibleHours: [],
    history,
  };
}
export function usePrimaryGym(userId: string, subscriptionId: number | undefined, packageId: number, enabled: boolean) {
  return useQuery({
    queryKey: ["primary-gym-v4", userId, subscriptionId],
    enabled: enabled && Boolean(subscriptionId),
    retry: false,
    queryFn: () => loadPrimaryGym(subscriptionId!, packageId),
  });
}
export interface PrimaryGymOption {
  gymId: string;
  name: string;
  coverImageUrl: string | null;
  city: string | null;
  location: string | null;
}

/** Gyms this subscription may use as primary (package + primary enabled), paged on the server. */
export function usePrimaryGymOptions(subscriptionId: number, q: string, page: number, pageSize: number) {
  return useQuery({
    queryKey: ["primary-gym-options", subscriptionId, q, page, pageSize],
    queryFn: () =>
      apiGet<{ items: PrimaryGymOption[]; total: number }>(`/api/v1/admin/subscriptions/${subscriptionId}/home-gym/gyms`, {
        params: { q: q || undefined, page, pageSize },
      }),
    placeholderData: (prev) => prev,
  });
}

export function useChangePrimaryGym(userId: string, subscriptionId: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (gymId: number) =>
      apiPut(homeGymUrl(subscriptionId), { gymId, source: "ADMIN" }),
    onSuccess: () =>
      client.invalidateQueries({ queryKey: ["primary-gym-v4", userId] }),
  });
}
export function errorCode(error: unknown): string | null {
  if (!(error instanceof ApiError)) return null;
  const body = error.payload as {
    error?: { code?: string };
    code?: string;
  } | null;
  return body?.error?.code ?? body?.code ?? null;
}
