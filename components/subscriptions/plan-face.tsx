import {
  Airplane01Icon,
  Apple01Icon,
  Award01Icon,
  BathtubIcon,
  BeachIcon,
  BicycleIcon,
  BlushBrushIcon,
  BodySoapIcon,
  BoxingGlove01Icon,
  Building03Icon,
  CalendarCheckIn01Icon,
  Car01Icon,
  ClipboardListIcon,
  Clock01Icon,
  Coffee01Icon,
  Coffee02Icon,
  Coins01Icon,
  CrownIcon,
  CubeIcon,
  DiscountTag01Icon,
  DropletIcon,
  Dumbbell01Icon,
  EquipmentWeightliftingIcon,
  FavouriteIcon,
  FerrisWheelIcon,
  FireIcon,
  GiftIcon,
  GlassWaterIcon,
  GymnasticIcon,
  HangerIcon,
  IceCubesIcon,
  KettlebellIcon,
  Location01Icon,
  LockerIcon,
  ManWomanIcon,
  MilkBottleIcon,
  MusicNote01Icon,
  PercentSquareIcon,
  PillIcon,
  PillowIcon,
  SaladIcon,
  ScaleIcon,
  ScissorsIcon,
  ShampooIcon,
  Shield01Icon,
  ShoesIcon,
  SnowIcon,
  SparklesIcon,
  StethoscopeIcon,
  StudentIcon,
  Sun01Icon,
  SwimmingIcon,
  TShirtIcon,
  TennisRacketIcon,
  Tick02Icon,
  Time02Icon,
  TissuePaperIcon,
  ToiletIcon,
  TowelsIcon,
  UserGroupIcon,
  WhistleIcon,
  Wifi01Icon,
  WorkoutRunIcon,
  WorkoutStretchingIcon,
  Yoga01Icon,
  YogaMatIcon,
} from '@hugeicons/core-free-icons'
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react'
import { cn } from '@/lib/utils'
import { PLAN_ORDER, planTier, planSortRank, type PlanTier } from '@/modules/subscriptions/plan-tier'

export { PLAN_ORDER, planTier, planSortRank, type PlanTier }

// Copied from landing (features/home/components/MembershipBadge.tsx), so a plan looks the same in both apps.
export const PLAN_SURFACE: Record<PlanTier, string> = {
  bronze: 'bg-[linear-gradient(135deg,#f6e0c8,#d8a673_55%,#e9c6a0)]',
  silver: 'bg-[linear-gradient(135deg,#f3f5f9,#c1cadb_55%,#dfe5ee)]',
  gold: 'bg-[linear-gradient(135deg,#fdf3d3,#f0cd78_55%,#f8e3ab)]',
  platinum: 'bg-[linear-gradient(135deg,#e2e2e4,#9c9ca1_55%,#c8c8cc)]',
}

const FACE: Record<PlanTier, { name: string; figure: string; emblem: string }> = {
  bronze: { name: 'text-[#5f3110]', figure: 'bg-[linear-gradient(160deg,#d9a774,#b97f48)]', emblem: '[mask:url(/images/plans/bronze-card.webp)_center/contain_no-repeat]' },
  silver: { name: 'text-[#35425a]', figure: 'bg-[linear-gradient(160deg,#a3aec5,#7885a2)]', emblem: '[mask:url(/images/plans/silver-card.webp)_center/contain_no-repeat]' },
  gold: { name: 'text-[#634400]', figure: 'bg-[linear-gradient(160deg,#e9c66e,#c99a32)]', emblem: '[mask:url(/images/plans/gold-card.webp)_center/contain_no-repeat]' },
  platinum: { name: 'text-[#26262b]', figure: 'bg-[linear-gradient(160deg,#a9a9af,#7a7a81)]', emblem: '[mask:url(/images/plans/platinum-card.webp)_center/contain_no-repeat]' },
}

/** The landing site's membership badge (features/home/components/MembershipBadge.tsx), squared off for the admin. */
export function PlanBadge({
  id,
  name,
  muted,
  months,
  monthsLabel,
  className,
}: {
  id: string | number
  name: string
  muted?: boolean
  /** The plan's length in months, in a white box at the chip's end; monthsLabel ("3 ay") is its tooltip. */
  months?: number
  monthsLabel?: string
  className?: string
}) {
  const tier = planTier(name)
  const length = months ? (
    <span
      title={monthsLabel}
      aria-label={monthsLabel}
      className="-mr-2 ml-1.5 flex h-[22px] min-w-[22px] items-center justify-center rounded-[3px] bg-white px-1 text-xs font-semibold text-[#14234b] tabular-nums shadow-[0_1px_1px_rgb(0_0_0/0.08)]"
    >
      {months}
    </span>
  ) : null
  if (!tier) {
    return <span className={cn('inline-flex h-7 items-center rounded-[4px] bg-[#eef3f6] px-2 text-[13px] font-medium whitespace-nowrap text-[#14234b]', muted && 'opacity-50', className)}>{name}{length}</span>
  }
  return (
    <span
      title={name}
      className={cn('inline-flex h-7 w-fit shrink-0 items-center gap-1 rounded-[4px] pr-2.5 pl-1 text-[13px] font-medium whitespace-nowrap', PLAN_SURFACE[tier], FACE[tier].name, muted && 'opacity-50 grayscale-[40%]', className)}
    >
      <span aria-hidden className={cn('inline-block size-[22px] shrink-0 bg-current', MARK[tier])} />
      {tier[0].toUpperCase() + tier.slice(1)}
      {length}
    </span>
  )
}

const MARK: Record<PlanTier, string> = {
  bronze: '[mask:url(/images/plans/bronze-mark.webp)_center/contain_no-repeat]',
  silver: '[mask:url(/images/plans/silver-mark.webp)_center/contain_no-repeat]',
  gold: '[mask:url(/images/plans/gold-mark.webp)_center/contain_no-repeat]',
  platinum: '[mask:url(/images/plans/platinum-mark.webp)_center/contain_no-repeat]',
}

/** The plan's emblem on its metal, as a square icon tile. */
export function PlanMark({ tier, className }: { tier: PlanTier; className?: string }) {
  return (
    <span aria-hidden className={cn('flex size-9 shrink-0 items-center justify-center rounded-xl', PLAN_SURFACE[tier], FACE[tier].name, className)}>
      <span className={cn('size-6 bg-current', MARK[tier])} />
    </span>
  )
}

/** The plan as a membership card: brushed metal, its emblem pressed in, its name. */
export function PlanFace({ tier, name, children }: { tier: PlanTier | null; name: string; children?: React.ReactNode }) {
  return (
    <div
      className={cn(
        'relative aspect-[1.586] overflow-hidden rounded-[6px] shadow-[0_12px_24px_-12px_rgba(2,22,42,0.35)]',
        tier ? PLAN_SURFACE[tier] : 'bg-[linear-gradient(135deg,#d7f6fa,#7fd3df_55%,#b8ebf2)]',
      )}
    >
      <span aria-hidden className="absolute inset-0 bg-[url(/images/plans/brushed-metal.svg)] bg-cover opacity-45 mix-blend-soft-light" />
      {tier && (
        // The same emblem three times: a lit lower edge, a shaded upper edge, and the face between them.
        <span aria-hidden className="absolute top-1/2 right-[5%] aspect-square h-[82%] -translate-y-1/2">
          <span className={cn('absolute inset-0 translate-x-px translate-y-[1.5px] bg-white/80', FACE[tier].emblem)} />
          <span className={cn('absolute inset-0 -translate-x-px -translate-y-px bg-black/25', FACE[tier].emblem)} />
          <span className={cn('absolute inset-0', FACE[tier].emblem, FACE[tier].figure)} />
        </span>
      )}
      <h3
        className={cn(
          'absolute bottom-4 left-5 max-w-[60%] truncate text-2xl leading-none font-medium tracking-tight',
          tier ? FACE[tier].name : 'text-[#0b4f6c]',
        )}
      >
        {name}
      </h3>
      {children}
    </div>
  )
}

/**
 * Icons an admin can pick for a service. The key is what the API stores (order-backend accepts
 * [a-z0-9-]{1,40}), so keys must never be renamed; add new ones instead.
 */
export const SERVICE_ICONS: Record<string, { icon: IconSvgElement; label: string }> = {
  dumbbell: { icon: Dumbbell01Icon, label: 'Fitness zal' },
  calendar: { icon: CalendarCheckIn01Icon, label: 'Giriş' },
  protein: { icon: MilkBottleIcon, label: 'Protein' },
  snow: { icon: SnowIcon, label: 'Dondurma' },
  coin: { icon: Coins01Icon, label: 'FitCoin' },
  building: { icon: Building03Icon, label: 'Zallar' },
  tshirt: { icon: TShirtIcon, label: 'Geyim' },
  plane: { icon: Airplane01Icon, label: 'Səyahət' },
  clinic: { icon: StethoscopeIcon, label: 'Klinika' },
  percent: { icon: PercentSquareIcon, label: 'Endirim' },
  gift: { icon: GiftIcon, label: 'Hədiyyə' },
  swim: { icon: SwimmingIcon, label: 'Hovuz' },
  run: { icon: WorkoutRunIcon, label: 'Məşq' },
  group: { icon: UserGroupIcon, label: 'Qrup' },
  clock: { icon: Clock01Icon, label: 'Vaxt' },
  food: { icon: Apple01Icon, label: 'Qidalanma' },
  water: { icon: DropletIcon, label: 'Su' },
  spa: { icon: SparklesIcon, label: 'Spa' },
  heart: { icon: FavouriteIcon, label: 'Sağlamlıq' },
  shield: { icon: Shield01Icon, label: 'Sığorta' },
  award: { icon: Award01Icon, label: 'Bonus' },
  parking: { icon: Car01Icon, label: 'Parkinq' },
  location: { icon: Location01Icon, label: 'Məkan' },
  wifi: { icon: Wifi01Icon, label: 'Wi-Fi' },
  tick: { icon: Tick02Icon, label: 'Digər' },
}

// shortcut: services are free text, so icons go by words (as on landing); match by an id once the API has one.
const FEATURES: { words: RegExp; icon: IconSvgElement }[] = [
  { words: /fitness (zal|hall)|фитнес-зал/i, icon: Dumbbell01Icon },
  { words: /giriş|visit|entr(y|ies)|визит|посещ/i, icon: CalendarCheckIn01Icon },
  { words: /protein|proteyn|протеин/i, icon: MilkBottleIcon },
  { words: /dondurma|freez|замороз/i, icon: SnowIcon },
  { words: /fitcoin/i, icon: Coins01Icon },
  { words: /bronze|бронз/i, icon: Building03Icon },
  { words: /gey[iİ]m|cloth|sportswear|одежд/i, icon: TShirtIcon },
  { words: /tur agent|tour|турфирм|турагент/i, icon: Airplane01Icon },
  { words: /klinika|clinic|клиник|hospital|reabilitasiya|rehab|реабилит/i, icon: StethoscopeIcon },
  // Gym facilities (zal xidmətləri); after the plan features so plan ordering is unchanged.
  { words: /duş|shower|душ/i, icon: DropletIcon },
  { words: /hovuz|pool|swim|бассейн|плаван/i, icon: SwimmingIcon },
  { words: /sauna|hamam|spa\b|сауна|баня|хамам|masaj|massage|массаж/i, icon: SparklesIcon },
  { words: /park(inq|ing|овк)|dayanaca[qğ]|car\b|авто/i, icon: Car01Icon },
  { words: /wi[- ]?fi|internet|интернет/i, icon: Wifi01Icon },
  { words: /soyunma|locker|раздевал|şkaf|шкаф|paltar dəyiş|dolab/i, icon: LockerIcon },
  { words: /\bfen(i)?\b|hair ?dryer|фен/i, icon: SparklesIcon },
  { words: /qrup|group|групп/i, icon: UserGroupIcon },
  { words: /kardio|cardio|кардио|trenajor|тренажер/i, icon: WorkoutRunIcon },
  // Gym service names as entered on prod (Azerbaijani first); specific ones before the discount/gift catch-alls.
  { words: /fit\w*ss/i, icon: Dumbbell01Icon },
  { words: /yoga|йога|meditasiya|медитац|nəfəs/i, icon: Yoga01Icon },
  { words: /pilates|пилатес|\bmat\b/i, icon: YogaMatIcon },
  { words: /stret[çc]|stretch|растяж/i, icon: WorkoutStretchingIcon },
  { words: /boks|box|döyüş|mma|kick|cüdo|güləş|бокс/i, icon: BoxingGlove01Icon },
  { words: /ten+is|padel|ra[kq]et|roket|badminton|volan|теннис/i, icon: TennisRacketIcon },
  { words: /cycling|velo|spinning/i, icon: BicycleIcon },
  { words: /rəqs|zumba|aerob|dance|танц|musiqi|music/i, icon: MusicNote01Icon },
  { words: /crossfit|trx|womfit/i, icon: EquipmentWeightliftingIcon },
  { words: /gimnast|gymnast/i, icon: GymnasticIcon },
  { words: /coach|müəllim|məşqçi|[iİ]nstruktor|тренер|trainer/i, icon: WhistleIcon },
  { words: /proqram|program/i, icon: ClipboardListIcon },
  { words: /dəsmal|towel|полотен/i, icon: TowelsIcon },
  { words: /sabun|soap|мыло/i, icon: BodySoapIcon },
  { words: /şampun|shampoo|шампун/i, icon: ShampooIcon },
  { words: /xalat|xələt|robe|халат/i, icon: HangerIcon },
  { words: /tərlik|slipper|тапоч/i, icon: ShoesIcon },
  { words: /kofe|coffee|кофе/i, icon: Coffee01Icon },
  { words: /çay|\btea\b|чай/i, icon: Coffee02Icon },
  { words: /\bbuz\b|\bice\b|лёд/i, icon: IceCubesIcon },
  { words: /^su\b|\bwater\b|вода/i, icon: GlassWaterIcon },
  { words: /san[iy]*t|saitar|tualet|toilet|туалет/i, icon: ToiletIcon },
  { words: /yastıq|yatıq|pillow|подуш/i, icon: PillowIcon },
  { words: /pled|bled|ədyal|odyal|blanket|плед/i, icon: PillowIcon },
  { words: /salfet|qulaq çöp|tissue|салфет/i, icon: TissuePaperIcon },
  { words: /kisə|venik|веник/i, icon: BathtubIcon },
  { words: /buxar|steam|пар(ная|илк)/i, icon: FireIcon },
  { words: /cak+uz+i|jacuzzi|джакузи/i, icon: BathtubIcon },
  { words: /duz otağ|salt room|соляная/i, icon: CubeIcon },
  { words: /blok|kəmər|inventar|block|strap/i, icon: KettlebellIcon },
  { words: /solari|солярий/i, icon: Sun01Icon },
  { words: /çimərlik|beach|пляж/i, icon: BeachIcon },
  { words: /uşaq|attraksion|\bkids?\b|детск/i, icon: FerrisWheelIcon },
  { words: /v[iİ]p/i, icon: CrownIcon },
  { words: /vitamin|витамин/i, icon: PillIcon },
  { words: /detoks|diyet|diet|qida|fit ?bar|fitmarket/i, icon: SaladIcon },
  { words: /analiz|tahita|çəki|analysis|весы/i, icon: ScaleIcon },
  { words: /saç|hair|волос/i, icon: ScissorsIcon },
  { words: /hicama|kosmetol|lazer|laser|gözəl|gözllik|manikür|üz-qaş|baxım|beauty|космет/i, icon: BlushBrushIcon },
  { words: /tələbə|student|студент/i, icon: StudentIcon },
  { words: /qadın|kişi|women|woman|женск/i, icon: ManWomanIcon },
  { words: /\bsaat\b|hour|час/i, icon: Time02Icon },
  { words: /endirim|discount|скидк|%/i, icon: DiscountTag01Icon },
  { words: /hədiyyə|gift|подар/i, icon: GiftIcon },
]

/** A service's icon: the admin's pick, else one from its words, else a tick. */
export const serviceIcon = (text: string, picked?: string) =>
  (picked && SERVICE_ICONS[picked]?.icon) || FEATURES.find(({ words }) => words.test(text))?.icon || Tick02Icon

/** Each service with the icon the admin picked, in the same order on every plan; unknown ones go last. */
export const planFeatures = (texts: string[], picked: Record<string, string> = {}) =>
  [...new Set(texts)]
    .map((text) => {
      const found = FEATURES.findIndex(({ words }) => words.test(text))
      return { text, picked: picked[text], order: found < 0 ? FEATURES.length : found }
    })
    .sort((a, b) => a.order - b.order)

/** An icon the admin uploaded: catalog's stream address, the only form order-backend keeps. */
export const isUploadedIcon = (value?: string): value is string => !!value && /^\/api\/v1\/media\/stream\/\d{1,19}$/.test(value)

/** A picture rather than a built-in icon key: an uploaded address, a stored file's URL, or a local preview before saving. */
export const isCustomIcon = (value?: string): value is string =>
  isUploadedIcon(value) || (!!value && /^(blob:|https?:\/\/|\/)/.test(value))

/** A service's icon: the uploaded picture, the picked built-in one, or one from its words. */
export function ServiceIcon({ text, picked, size = 18, className }: { text: string; picked?: string; size?: number; className?: string }) {
  if (isCustomIcon(picked)) {
    // eslint-disable-next-line @next/next/no-img-element -- our API's or a local preview, not a static asset
    return <img src={picked} alt="" width={size} height={size} className={cn('shrink-0 object-contain', className)} />
  }
  return <HugeiconsIcon aria-hidden icon={serviceIcon(text, picked)} size={size} className={cn('shrink-0 text-[#00a3b8]', className)} />
}
