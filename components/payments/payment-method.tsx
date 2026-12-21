import Image from 'next/image'
import { CalendarClock, CreditCard, Smartphone, type LucideIcon } from 'lucide-react'

/** Every payment logo, by the name shown (public/images/payment-methods, from the banks' own site icons). */
export const PAYMENT_LOGO: Record<string, string> = {
  ABB: '/images/payment-methods/abb.png',
  'Kapital Bank': '/images/payment-methods/kapital.png',
  Birbank: '/images/payment-methods/birbank.png',
  'Birbank Böl ödə': '/images/payment-methods/birbank.png',
  'Bank of Baku': '/images/payment-methods/bob.png',
  Epoint: '/images/payment-methods/epoint.png',
  'Google Pay': '/images/payment-methods/google-pay.svg',
  'Apple Pay': '/images/payment-methods/apple-pay.svg',
  FitCoin: '/images/payment-methods/fitcoin.svg',
}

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
  ABB_PAYMENT: ['ABB', 'card'],
  KAPITAL: ['Kapital Bank', 'card'],
  'KAPITAL BANK': ['Kapital Bank', 'card'],
  KAPITAL_PAYMENT: ['Kapital Bank', 'card'],
  KAPITAL_INSTALLMENT: ['Kapital Bank', 'split'],
  KAPITAL_BOL_ODE: ['Birbank Böl ödə', 'split'],
  BIRBANK: ['Birbank', 'card'],
  EPOINT: ['Epoint', 'card'],
  BOB: ['Bank of Baku', 'card'],
  BOB_PAYMENT: ['Bank of Baku', 'card'],
  BOB_INSTALLMENT: ['Bank of Baku', 'split'],
  COIN: ['FitCoin', null],
  FITCOIN: ['FitCoin', null],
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

/** Provider on top, how it was paid underneath; the bank's logo when known, else an icon for the kind. */
export function PaymentMethod({ method }: { method?: string | null }) {
  const m = parse(method)
  if (!m) return <span className="text-[#94a3b8]">—</span>
  const [kindLabel, Icon] = KIND[m.kind ?? 'card']
  const logo = PAYMENT_LOGO[m.name]
  return (
    <span className="inline-flex max-w-full min-w-0 items-center gap-2.5">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-[6px] border border-[rgb(1_23_41/0.08)] bg-white text-[#0e7c8c]">
        {logo ? <Image src={logo} width={20} height={20} alt="" className="size-5 object-contain" /> : <Icon size={15} strokeWidth={1.75} />}
      </span>
      <span className="flex min-w-0 flex-col leading-tight">
        <span className="truncate">{m.name}</span>
        {m.kind ? <span className="mt-0.5 truncate text-xs">{kindLabel}</span> : null}
      </span>
    </span>
  )
}
