import { useQuery } from "@tanstack/react-query";
import { apiGet } from "@/lib/api/client";

export interface PackageNameResponse {
  id: number;
  name: string;
}

function normalizePackageNames(res: unknown): PackageNameResponse[] {
  if (Array.isArray(res)) return res as PackageNameResponse[];
  if (res && typeof res === "object") {
    const obj = res as Record<string, unknown>;
    if (Array.isArray(obj.data)) return obj.data as PackageNameResponse[];
    if (Array.isArray(obj.items)) return obj.items as PackageNameResponse[];
  }
  return [];
}

export function useSubscriptionPackages() {
  return useQuery<PackageNameResponse[]>({
    queryKey: ["subscription-packages-names"],
    queryFn: async () => {
      const res = await apiGet<unknown>(
        "/api/v1/admin/subscription-packages/names",
      );
      return normalizePackageNames(res);
    },
  });
}
