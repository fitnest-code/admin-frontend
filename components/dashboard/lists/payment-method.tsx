import Image from 'next/image'
import { CalendarClock, CreditCard, Landmark, Smartphone, type LucideIcon } from 'lucide-react'

/** Each provider's tile colour: close to the bank's own, so a column of them scans by bank. */
const PROVIDER: Record<string, { name: string; color: string; icon: LucideIcon }> = {
  EPOINT: { name: 'Epoint', color: '#0891b2', icon: CreditCard },
  ABB: { name: 'ABB', color: '#1d4ed8', icon: Landmark },
  ABB_BNPL: { name: 'ABB', color: '#1d4ed8', icon: CalendarClock },
  KAPITAL: { name: 'Kapital Bank', color: '#dc2626', icon: Landmark },
  KAPITAL_BOL_ODE: { name: 'Birbank', color: '#b91c1c', icon: CalendarClock },
  BIRBANK_BOL_ODE: { name: 'Birbank', color: '#b91c1c', icon: CalendarClock },
  BOB: { name: 'Bank of Baku', color: '#15803d', icon: Landmark },
}

/** How it was paid within the provider; types not listed here read as a card payment. */
function howPaid(provider: string, type?: string | null): { label: string; icon?: LucideIcon } {
  if (type === 'GOOGLE_PAY') return { label: 'Google Pay', icon: Smartphone }
  if (type === 'APPLE_PAY') return { label: 'Apple Pay', icon: Smartphone }
  if (provider === 'ABB_BNPL') return { label: 'Hissə-hissə' }
  if (provider.endsWith('BOL_ODE')) return { label: 'Böl Ödə' }
  if (type?.endsWith('INSTALLMENT')) return { label: 'Taksit', icon: CalendarClock }
  return { label: 'Kart' }
}

/** A provider tile, its name, and how it was paid ("Kart", "Google Pay", "Taksit"). */
export function PaymentMethod({
  provider,
  type,
  fallback,
}: {
  provider: string | null
  type?: string | null
  /** The backend's display name, for a provider not listed here */
  fallback: string | null
}) {
  if (provider === 'COIN') {
    return (
      <span className="flex items-center gap-2.5">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-[6px] bg-[#00b4cc]/12">
          <Image src="/coin.svg" width={18} height={18} alt="" />
        </span>
        <span className="leading-tight">
          <span className="block font-medium text-foreground">FitCoin</span>
          <span className="block text-xs text-muted-foreground">Tam coin ilə</span>
        </span>
      </span>
    )
  }
  const known = provider ? PROVIDER[provider] : undefined
  if (!provider || !known) {
    return <span className="text-foreground">{fallback?.replace(/ \+ FitCoin$/, '') || '—'}</span>
  }
  const how = howPaid(provider, type)
  const Icon = how.icon ?? known.icon
  return (
    <span className="flex items-center gap-2.5">
      <span
        aria-hidden="true"
        className="flex size-8 shrink-0 items-center justify-center rounded-[6px]"
        style={{ background: `color-mix(in srgb, ${known.color} 12%, transparent)`, color: known.color }}
      >
        <Icon size={16} strokeWidth={1.9} />
      </span>
      <span className="min-w-0 leading-tight">
        <span className="block truncate font-medium text-foreground">{known.name}</span>
        <span className="block text-xs text-muted-foreground">{how.label}</span>
      </span>
    </span>
  )
}
