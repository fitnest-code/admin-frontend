import { StatusBadge } from '@/components/ui/status-badge'

/** A partner's role, named as the gym's: "Zal super admini" or "Zal admini". */
export function PartnerRoleBadge({ superAdmin }: { superAdmin: boolean }) {
  return <StatusBadge tone={superAdmin ? 'brand' : 'neutral'}>{superAdmin ? 'Zal super admini' : 'Zal admini'}</StatusBadge>
}
