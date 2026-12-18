// Copied from landing (features/home/components/MembershipBadge.tsx), so a plan looks the same in both apps.
export type PlanTier = 'bronze' | 'silver' | 'gold' | 'platinum'
export const PLAN_ORDER: PlanTier[] = ['bronze', 'silver', 'gold', 'platinum']

const TIER_BY_ID: Record<string, PlanTier> = { '1': 'bronze', '2': 'silver', '3': 'gold', '4': 'platinum' }

/** Tier by package id (same in every language), else by name; other packages get the plain brand card. */
export function planTier(id: string, name: string): PlanTier | null {
  if (TIER_BY_ID[id]) return TIER_BY_ID[id]
  const lower = name.toLowerCase()
  return (['platinum', 'gold', 'silver', 'bronze'] as const).find((tier) => lower.includes(tier)) ?? null
}
