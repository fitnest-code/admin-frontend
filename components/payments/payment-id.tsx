type PaymentIdProps = {
  value?: string | null
  /** The number was issued by the bank or Epoint, not by us. */
  fromBank: boolean
  /** One line with an ellipsis, for table cells. */
  truncate?: boolean
}

/** A payment number; ones a bank can look up carry a small "Bank" tag. */
export function PaymentId({ value, fromBank, truncate }: PaymentIdProps) {
  if (!value) return <span className="text-[#94a3b8]">—</span>
  return (
    <span title={fromBank ? `${value} — bankın nömrəsi` : value} className={truncate ? 'flex max-w-full min-w-0 items-center gap-1.5' : 'inline-flex max-w-full items-center gap-1.5'}>
      <span className={truncate ? 'truncate tabular-nums' : 'break-all tabular-nums'}>{value}</span>
      {fromBank ? (
        <span className="inline-flex h-[18px] shrink-0 items-center rounded-[4px] border border-[#bfe6ec] bg-[#f0fafc] px-1.5 text-[10.5px] font-medium leading-none text-[#0e7c8c]">
          Bank
        </span>
      ) : null}
    </span>
  )
}
