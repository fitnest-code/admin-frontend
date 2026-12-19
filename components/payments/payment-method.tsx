import { CalendarClock, CreditCard, Smartphone, type LucideIcon } from 'lucide-react'

type Kind = 'card' | 'wallet' | 'split'
const KIND: Record<Kind, [string, LucideIcon]> = {
  card: ['Bank kartı', CreditCard],
  wallet: ['Mobil ödəniş', Smartphone],
  split: ['Hissə-hissə ödəniş', CalendarClock],
}

// Raw codes (order) and brand strings (payment history) -> provider + kind.
const KNOWN: Record<string, [string, Kind | null]> = {
  ABB_BNPL: ['ABB', 'split'],
  ABB_INSTALLMENT: ['ABB', 'split'],
  'ABB INSTALLMENT': ['ABB', 'split'],
  'BANK OF BAKU INSTALLMENT': ['Bank of Baku', 'split'],
  BIRBANK_BOL_ODE: ['Birbank Böl ödə', 'split'],
  ABB: ['ABB', 'card'],
  'BANK OF BAKU': ['Bank of Baku', 'card'],
  VISA: ['Visa', 'card'],
  MASTERCARD: ['Mastercard', 'card'],
  MAESTRO: ['Maestro', 'card'],
  AMEX: ['American Express', 'card'],
  CARD: ['Bank kartı', null],
  'GOOGLE PAY': ['Google Pay', 'wallet'],
  GOOGLE_PAY: ['Google Pay', 'wallet'],
  'APPLE PAY': ['Apple Pay', 'wallet'],
  APPLE_PAY: ['Apple Pay', 'wallet'],
}

function parse(method?: string | null): { name: string; kind: Kind | null } | null {
  const raw = method?.trim()
  if (!raw || /^(n\/a|unknown|null)$/i.test(raw)) return null
  const hit = KNOWN[raw.toUpperCase()]
  return hit ? { name: hit[0], kind: hit[1] } : { name: raw, kind: null }
}

/** One line for receipts and exports, e.g. "ABB · Hissə-hissə ödəniş". */
export function paymentMethodName(method?: string | null): string | null {
  const m = parse(method)
  return m ? (m.kind ? `${m.name} · ${KIND[m.kind][0]}` : m.name) : null
}

/** Provider on top, how it was paid underneath; the icon follows the kind. */
export function PaymentMethod({ method }: { method?: string | null }) {
  const m = parse(method)
  if (!m) return <span className="text-[#94a3b8]">—</span>
  const [kindLabel, Icon] = KIND[m.kind ?? 'card']
  return (
    <span className="inline-flex max-w-full min-w-0 items-center gap-2.5">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-[8px] border border-[#e6ebf0] bg-white text-[#0e7c8c]">
        <Icon size={15} strokeWidth={1.75} />
      </span>
      <span className="flex min-w-0 flex-col leading-[18px]">
        <span className="truncate text-[13.5px] font-medium text-[#14234b]">{m.name}</span>
        {m.kind ? <span className="truncate text-[12px] text-[#64748b]">{kindLabel}</span> : null}
      </span>
    </span>
  )
}
