import { CreditCard, Landmark, Smartphone } from 'lucide-react'

// Raw codes and brand strings from order (subscription) and payment (history) -> one readable name.
const NAMES: Record<string, string> = {
  ABB_BNPL: 'ABB BNPL',
  ABB_INSTALLMENT: 'ABB taksit',
  'ABB INSTALLMENT': 'ABB taksit',
  'BANK OF BAKU INSTALLMENT': 'Bank of Baku taksit',
  BIRBANK_BOL_ODE: 'Birbank Böl ödə',
  VISA: 'Visa',
  MASTERCARD: 'Mastercard',
  MAESTRO: 'Maestro',
  AMEX: 'American Express',
  CARD: 'Bank kartı',
  GOOGLE_PAY: 'Google Pay',
  APPLE_PAY: 'Apple Pay',
}
const CARDS = new Set(['Visa', 'Mastercard', 'Maestro', 'American Express', 'Bank kartı'])

export function paymentMethodName(method?: string | null): string | null {
  const raw = method?.trim()
  if (!raw || /^(n\/a|unknown|null)$/i.test(raw)) return null
  return NAMES[raw.toUpperCase()] ?? raw
}

/** Icon + name: wallet apps, cards, banks/instalments. "—" when unknown. */
export function PaymentMethod({ method }: { method?: string | null }) {
  const name = paymentMethodName(method)
  if (!name) return <span className="text-[#94a3b8]">—</span>
  const Icon = /pay$/i.test(name) ? Smartphone : CARDS.has(name) ? CreditCard : Landmark
  return (
    <span className="inline-flex max-w-full items-center gap-2 text-sm text-[#14234b]">
      <span className="flex size-7 shrink-0 items-center justify-center rounded-[6px] bg-[#eef3f6] text-[#476c8c]">
        <Icon size={14} />
      </span>
      <span className="truncate">{name}</span>
    </span>
  )
}
