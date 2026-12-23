import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "../api/client";
import { SubPackage, PriceTier } from "../subscription-data";
import { useI18nStore } from "../i18n";

export interface BackendPackageOption {
  option_id?: number;
  duration_months?: number;
  price_standard?: number;
  price_discounted?: number;
  campaign_price_discounted?: number | null;
  discount_start_at?: string | null;
  discount_end_at?: string | null;
  entry_limit?: number;
  is_active?: boolean;
}

/**
 * Create/update option payload. Campaign fields are sent together (or all null) because the backend
 * rejects a partial discount window and clears omitted fields.
 */
function toOptionPayload(t: PriceTier) {
  const durationMonths = parseInt(t.duration) || 1;
  const price = Number(t.price) || 0;
  const discount = Number(t.discountPrice) || 0;
  const campaignRaw = t.campaignPriceDiscounted;
  const campaign =
    campaignRaw === '' || campaignRaw == null || !Number.isFinite(Number(campaignRaw))
      ? null
      : Number(campaignRaw);
  return {
    durationMonths,
    priceStandard: price,
    priceDiscounted: discount ? discount : null,
    campaignPriceDiscounted: campaign != null && campaign > 0 ? campaign : null,
    discountStartAt: t.discountStartAt || null,
    discountEndAt: t.discountEndAt || null,
    entryLimit: Number(t.entryLimit) || 12,
    isActive: true,
  };
}

export interface BackendPackageResponse {
  package_id?: number;
  name?: string;
  is_active?: boolean;
  sort_order?: number;
  entry_limit?: number;
  benefits?: string[];
  benefit_icons?: (string | null)[];
  duration_options?: BackendPackageOption[];
}

export const useSubscriptions = (lang?: string) => {
  const queryClient = useQueryClient();
  const locale = useI18nStore((s) => s.locale);
  const activeLang = lang || locale;

  // 1. Get grouped packages mapped to SubPackage array
  const { data: packagesData, isLoading, refetch } = useQuery({
    queryKey: ["subscriptions", activeLang],
    queryFn: async () => {
      const res = await apiRequest<BackendPackageResponse[]>("/admin/subscription-packages", {
        headers: {
          "Accept-Language": activeLang,
        }
      });
      if (!Array.isArray(res)) return [];
      
      return res.map((pkg): SubPackage => {
        const idStr = String(pkg.package_id || `temp-${Math.random()}`);
        return {
          id: idStr,
          name: pkg.name || "Bronze",
          status: pkg.is_active !== false ? "active" : "inactive",
          entryLimit: pkg.entry_limit || 12,
          services: Array.isArray(pkg.benefits) ? pkg.benefits : [],
          serviceIcons: Object.fromEntries(
            (pkg.benefits ?? []).flatMap((text, i) => (pkg.benefit_icons?.[i] ? [[text, pkg.benefit_icons[i]]] : [])),
          ),
          priceTiers: Array.isArray(pkg.duration_options) 
            ? pkg.duration_options.map((opt): PriceTier => ({
                duration: opt.duration_months ? `${opt.duration_months} ay` : "1 ay",
                price: Number(opt.price_standard) || 0,
                discountPrice: Number(opt.price_discounted) || 0,
                campaignPriceDiscounted:
                  opt.campaign_price_discounted != null ? Number(opt.campaign_price_discounted) : '',
                discountStartAt: opt.discount_start_at ?? '',
                discountEndAt: opt.discount_end_at ?? '',
                entryLimit: opt.entry_limit || 12,
              }))
            : [{ duration: "1 ay", price: 0, discountPrice: 0, entryLimit: 12 }]
        };
      });
    },
  });

  // 2. Get flat options (as requested by user)
  const { data: flatOptions } = useQuery({
    queryKey: ["subscription-options", activeLang],
    queryFn: () => apiRequest<any[]>("/admin/subscription-packages/options", {
      headers: {
        "Accept-Language": activeLang,
      }
    }),
  });

  // 3. Create Package with options
  const createPackage = useMutation({
    mutationFn: async (input: {
      name: string;
      status: "active" | "inactive";
      entryLimit: number;
      services: string[];
      serviceIcons?: Record<string, string>;
      priceTiers: PriceTier[];
    }) => {
      const payload = {
        name: input.name,
        isActive: input.status === "active",
        sortOrder: 1,
        entryLimit: input.entryLimit,
        benefits: input.services.map((s) => ({ description: s, icon: input.serviceIcons?.[s] ?? null })),
        options: input.priceTiers.map(toOptionPayload),
      };

      return apiRequest("/admin/subscription-packages", {
        method: "POST",
        body: payload,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["subscriptions"] });
      queryClient.invalidateQueries({ queryKey: ["subscription-options"] });
      refetch();
    },
  });

  // 4. Update Package with options atomically
  const updatePackage = useMutation({
    mutationFn: async (input: {
      id: string;
      name: string;
      status: "active" | "inactive";
      entryLimit: number;
      services: string[];
      serviceIcons?: Record<string, string>;
      priceTiers: PriceTier[];
    }) => {
      const payload = {
        name: input.name,
        isActive: input.status === "active",
        sortOrder: 1,
        entryLimit: input.entryLimit,
        benefits: input.services.map((s) => ({ description: s, icon: input.serviceIcons?.[s] ?? null })),
        options: input.priceTiers.map(toOptionPayload),
      };

      return apiRequest(`/admin/subscription-packages/${input.id}`, {
        method: "PUT",
        body: payload,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["subscriptions"] });
      queryClient.invalidateQueries({ queryKey: ["subscription-options"] });
      refetch();
    },
  });

  // 5. Delete Package
  const deletePackage = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest(`/admin/subscription-packages/${id}`, {
        method: "DELETE",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["subscriptions"] });
      queryClient.invalidateQueries({ queryKey: ["subscription-options"] });
      refetch();
    },
  });

  // 6. Dedicated benefit POST
  const addBenefit = useMutation({
    mutationFn: async ({ packageId, description }: { packageId: string; description: string }) => {
      return apiRequest(`/admin/subscription-packages/${packageId}/benefits`, {
        method: "POST",
        params: { description },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["subscriptions"] });
      refetch();
    },
  });

  // 7. Dedicated benefit DELETE
  const deleteBenefit = useMutation({
    mutationFn: async ({ packageId, description }: { packageId: string; description: string }) => {
      return apiRequest(`/admin/subscription-packages/${packageId}/benefits`, {
        method: "DELETE",
        params: { description },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["subscriptions"] });
      refetch();
    },
  });

  // 8. Update Package Status directly
  const updatePackageStatus = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      return apiRequest(`/admin/subscription-packages/${id}/status`, {
        method: "PATCH",
        params: { isActive: String(isActive) },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["subscriptions"] });
      refetch();
    },
  });

  // 9. Bulk save translations for subscription packages
  const updateTranslations = useMutation({
    mutationFn: async (translations: { entityType: string; entityId: string; fieldName: string; languageCode: string; fieldValue: string }[]) => {
      return apiRequest("/admin/subscription-packages/translations/bulk", {
        method: "PUT",
        body: translations,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["subscriptions"] });
      refetch();
    },
  });

  return {
    packages: packagesData || [],
    flatOptions: flatOptions || [],
    isLoading,
    refetch,
    createPackage: createPackage.mutateAsync,
    updatePackage: updatePackage.mutateAsync,
    deletePackage: deletePackage.mutateAsync,
    addBenefit: addBenefit.mutateAsync,
    deleteBenefit: deleteBenefit.mutateAsync,
    updatePackageStatus: updatePackageStatus.mutateAsync,
    updateTranslations: updateTranslations.mutateAsync,
  };
};

export function useRawSubscriptionPackages() {
  const locale = useI18nStore((s) => s.locale);
  return useQuery<BackendPackageResponse[]>({
    queryKey: ["raw-subscription-packages", locale],
    queryFn: () =>
      apiRequest<BackendPackageResponse[]>("/admin/subscription-packages", {
        headers: {
          "Accept-Language": locale,
        },
      }),
  });
}

export function useAdminAssignSubscription() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      userId: number;
      planId: number;
      optionId: number;
      autoPaymentEnabled?: boolean;
      paymentMethod?: string;
    }) => {
      return apiRequest("/admin/subscriptions/assign", {
        method: "POST",
        body: {
          user_id: payload.userId,
          plan_id: payload.planId,
          option_id: payload.optionId,
          auto_payment_enabled: payload.autoPaymentEnabled ?? false,
          ...(payload.paymentMethod ? { payment_method: payload.paymentMethod } : {}),
        },
      });
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["customers", String(variables.userId)] });
      queryClient.invalidateQueries({ queryKey: ["customers", String(variables.userId), "subscription"] });
    },
  });
}
