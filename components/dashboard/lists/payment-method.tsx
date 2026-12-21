import Image from 'next/image'

/** Each provider's name and logo (public/images/payment-methods, taken from the banks' own site icons). */
const PROVIDER: Record<string, { name: string; logo: string }> = {
  EPOINT: { name: 'Epoint', logo: '/images/payment-methods/epoint.png' },
  ABB: { name: 'ABB', logo: '/images/payment-methods/abb.png' },
  ABB_BNPL: { name: 'ABB', logo: '/images/payment-methods/abb.png' },
  KAPITAL: { name: 'Kapital Bank', logo: '/images/payment-methods/kapital.png' },
  KAPITAL_BOL_ODE: { name: 'Birbank', logo: '/images/payment-methods/birbank.png' },
  BIRBANK_BOL_ODE: { name: 'Birbank', logo: '/images/payment-methods/birbank.png' },
  BOB: { name: 'Bank of Baku', logo: '/images/payment-methods/bob.png' },
  COIN: { name: 'FitCoin', logo: '/images/payment-methods/fitcoin.svg' },
}

const WALLET: Record<string, { name: string; logo: string }> = {
  GOOGLE_PAY: { name: 'Google Pay', logo: '/images/payment-methods/google-pay.svg' },
  APPLE_PAY: { name: 'Apple Pay', logo: '/images/payment-methods/apple-pay.svg' },
}

/** How it was paid within the provider; types not listed here read as a card payment. */
function howPaid(provider: string, type?: string | null): string {
  if (provider === 'COIN') return 'Tam coin ilə'
  if (provider === 'ABB_BNPL') return 'Hissə-hissə'
  if (provider.endsWith('BOL_ODE')) return 'Böl Ödə'
  if (type?.endsWith('INSTALLMENT')) return 'Taksit'
  return 'Kart'
}

function Logo({ src }: { src: string }) {
  return (
    <span className="flex size-8 shrink-0 items-center justify-center rounded-[6px] border border-[rgb(1_23_41/0.08)] bg-white">
      <Image src={src} width={20} height={20} alt="" className="size-5 object-contain" />
    </span>
  )
}

/**
 * The payment's logo and name, with how it was paid under it: "ABB / Kart", "Birbank / Böl Ödə".
 * A wallet payment leads with the wallet: "Google Pay / Epoint".
 */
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
  const known = provider ? PROVIDER[provider] : undefined
  if (!provider || !known) {
    return fallback ? <span>{fallback.replace(/ \+ FitCoin$/, '')}</span> : <span className="text-muted-foreground">—</span>
  }
  const wallet = type ? WALLET[type] : undefined
  const [logo, main, sub] = wallet ? [wallet.logo, wallet.name, known.name] : [known.logo, known.name, howPaid(provider, type)]
  return (
    <span className="flex items-center gap-2.5">
      <Logo src={logo} />
      <span className="min-w-0 leading-tight">
        <span className="block truncate">{main}</span>
        <span className="mt-0.5 block text-xs">{sub}</span>
      </span>
    </span>
  )
}
