import { Landmark } from 'lucide-react'
import { cn } from '@/lib/utils'

type PaymentIdProps = {
  value?: string | null
  /** The number was issued by the bank or Epoint, not by us. */
  fromBank: boolean
  /** One line with an ellipsis, for table cells. */
  truncate?: boolean
}

/** A payment number; the ones a bank can look up are highlighted. */
export function PaymentId({ value, fromBank, truncate }: PaymentIdProps) {
  if (!value) return <span>—</span>
  return (
    <span
      title={fromBank ? `${value} (bank nömrəsi)` : value}
      className={cn(
        'max-w-full min-w-0 items-center gap-1.5',
        truncate ? 'flex w-fit' : 'inline-flex',
        fromBank && 'rounded-md bg-[#e0f7fa] px-2 py-0.5 text-[#006b7a]',
      )}
    >
      {fromBank && <Landmark size={14} className="shrink-0" role="img" aria-label="Bank nömrəsi" />}
      <span className={truncate ? 'truncate' : 'break-all'}>{value}</span>
    </span>
  )
}
