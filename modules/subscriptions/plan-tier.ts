// The one place a plan NAME becomes a tier (any of az/en/ru, any letter case). Same rule as the other apps.
export type PlanTier = 'bronze' | 'silver' | 'gold' | 'platinum'
export const PLAN_ORDER: PlanTier[] = ['bronze', 'silver', 'gold', 'platinum']

const fold = (s: string) =>
  s.replace(/[İI]/g, 'i').toLowerCase()
    .replace(/ı/g, 'i').replace(/ü/g, 'u').replace(/ş/g, 's').replace(/ç/g, 'c')
    .replace(/ö/g, 'o').replace(/ğ/g, 'g').replace(/ə/g, 'e').replace(/ё/g, 'е').trim()

// Checked in this order; first hit wins.
const TIER_WORDS: [PlanTier, string[]][] = [
  ['platinum', ['platin', 'платин']],
  ['gold', ['gold', 'qizil', 'золот']],
  ['silver', ['silver', 'gumus', 'серебр']],
  ['bronze', ['bronz', 'burunc', 'бронз']],
]

/** Tier from the plan name; null when the name is not one of the four (callers keep their own fallback). */
export function planTier(name: string | null | undefined): PlanTier | null {
  const n = fold(name ?? '')
  return TIER_WORDS.find(([, words]) => words.some((w) => n.includes(w)))?.[0] ?? null
}

/** 1 bronze .. 4 platinum; 0 for an unknown name. */
export function planRank(name: string | null | undefined): number {
  const tier = planTier(name)
  return tier ? PLAN_ORDER.indexOf(tier) + 1 : 0
}

/** Sort key: tiers first in order, other plans after. */
export const planSortRank = (name: string | null | undefined) => planRank(name) || PLAN_ORDER.length + 1
