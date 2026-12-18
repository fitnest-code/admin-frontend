'use client'

import { PlanBadge } from '@/components/subscriptions/plan-face'

/** Tier badge by plan name; the same landing-style face as the customers table (PlanBadge). */
export function SubscriptionBadge({ type, className }: { type: string; className?: string }) {
  return <PlanBadge id="" name={type} className={className} />
}
