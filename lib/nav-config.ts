import type { IconSvgElement } from "@hugeicons/react";
import {
  Agreement02Icon,
  Analytics01Icon,
  Apple01Icon,
  BodyPartMuscleIcon,
  BubbleChatIcon,
  Building06Icon,
  ChartLineData01Icon,
  Coins01Icon,
  CreditCardIcon,
  DashboardSquare02Icon,
  Dumbbell01Icon,
  File01Icon,
  HelpCircleIcon,
  Home01Icon,
  InboxIcon,
  Invoice01Icon,
  Layers01Icon,
  LibraryIcon,
  Settings02Icon,
  Store01Icon,
  Target02Icon,
  TicketStarIcon,
  UserGroup03Icon,
  UserGroupIcon,
  UserShield01Icon,
  UserStar01Icon,
  Wallet01Icon,
  WeightScale01Icon,
} from "@hugeicons/core-free-icons";

type Locale = typeof import("@/lib/i18n/locales/az").default;

export interface NavItem {
  key: string;
  labelKey: keyof Locale["nav"];
  icon: IconSvgElement;
  href: string;
}

/** One icon in the sidebar rail; its items fill the pane next to it. */
export interface NavSection {
  key: keyof Locale["navSection"];
  icon: IconSvgElement;
  items: NavItem[];
}

export const NAV_SECTIONS: NavSection[] = [
  {
    key: "main",
    icon: Home01Icon,
    items: [
      { key: "dashboard", labelKey: "dashboard", icon: DashboardSquare02Icon, href: "/" },
      { key: "musteriler", labelKey: "customers", icon: UserGroupIcon, href: "/customers" },
    ],
  },
  {
    key: "payments",
    icon: Wallet01Icon,
    items: [
      { key: "payments-analytics", labelKey: "paymentsAnalytics", icon: ChartLineData01Icon, href: "/odenisler" },
      { key: "birbank-bol-ode", labelKey: "birbankBolOde", icon: CreditCardIcon, href: "/odenisler/birbank-bol-ode" },
    ],
  },
  {
    key: "reports",
    icon: Analytics01Icon,
    items: [
      { key: "zallar-uzre-odenis", labelKey: "reportsGymPayments", icon: Invoice01Icon, href: "/hesabatlar/zallar-uzre-odenis" },
      { key: "umumi-hesabatlar", labelKey: "reportsGeneral", icon: File01Icon, href: "/hesabatlar/umumi-hesabatlar" },
    ],
  },
  {
    key: "partners",
    icon: Building06Icon,
    items: [
      { key: "gyms", labelKey: "gyms", icon: Dumbbell01Icon, href: "/gyms" },
      { key: "stores", labelKey: "stores", icon: Store01Icon, href: "/stores" },
    ],
  },
  {
    key: "partnerships",
    icon: Agreement02Icon,
    items: [
      { key: "partners", labelKey: "partners", icon: Agreement02Icon, href: "/partners" },
      { key: "partnerApplications", labelKey: "partnerApplications", icon: InboxIcon, href: "/partners/applications" },
    ],
  },
  {
    key: "content",
    icon: LibraryIcon,
    items: [
      { key: "subscriptions", labelKey: "subscriptions", icon: TicketStarIcon, href: "/subscriptions" },
      { key: "campaign", labelKey: "campaign", icon: Coins01Icon, href: "/campaign" },
      { key: "categories", labelKey: "categories", icon: Layers01Icon, href: "/categories" },
      { key: "goals", labelKey: "goals", icon: Target02Icon, href: "/goals" },
      { key: "bmi", labelKey: "bmi", icon: WeightScale01Icon, href: "/bmi" },
      { key: "diet", labelKey: "diet", icon: Apple01Icon, href: "/diet" },
      { key: "mesq", labelKey: "training", icon: BodyPartMuscleIcon, href: "/mesq" },
      { key: "faq", labelKey: "faq", icon: HelpCircleIcon, href: "/faq" },
    ],
  },
  {
    key: "team",
    icon: UserGroup03Icon,
    items: [
      { key: "fitnest-staff", labelKey: "fitnestStaff", icon: UserStar01Icon, href: "/fitnest-staff" },
      { key: "admins", labelKey: "admins", icon: UserShield01Icon, href: "/admins" },
      { key: "omnichannel", labelKey: "omnichannel", icon: BubbleChatIcon, href: "/omnichannel" },
    ],
  },
];

/** Pinned to the bottom of the sidebar rail. */
export const SETTINGS_ITEM: NavItem = { key: "tenzimlemeler", labelKey: "settings", icon: Settings02Icon, href: "/settings" };

export const NAV_ITEMS: NavItem[] = [...NAV_SECTIONS.flatMap((s) => s.items), SETTINGS_ITEM];

/**
 * The menu item for a page: the longest href that matches, so /partners/applications
 * picks "Partnyor müraciətləri", not "Partnyorlar".
 */
export function activeNavItem(pathname: string): NavItem | undefined {
  return NAV_ITEMS.filter((i) => (i.href === "/" ? pathname === "/" : pathname === i.href || pathname.startsWith(i.href + "/")))
    .sort((a, b) => b.href.length - a.href.length)[0];
}
