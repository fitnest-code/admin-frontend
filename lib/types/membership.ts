export const TIERS = ["BRONZE", "SILVER", "GOLD", "PLATINUM"] as const;
export type Tier = (typeof TIERS)[number];
export const DAYS = [
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
  "SUNDAY",
] as const;
export type Day = (typeof DAYS)[number];
export type NoticeLanguage = "AZ" | "EN" | "RU";
export interface PackageRule {
  packageId: number;
  tier: Tier;
  included: boolean;
  primaryEnabled: boolean;
  entryPrice: number;
  primaryMonthlyPrice: number | null;
  categories: string[];
  primaryDisabledAt?: string | null;
}
export interface TimeRule {
  days: Day[];
  start: string;
  end: string;
  allowedTiers: Tier[];
  priceTier: Tier;
}
export interface MembershipPolicy {
  version: number;
  timeRulesEnabled: boolean;
  packages: PackageRule[];
  timeRules: TimeRule[];
}
export interface PackageDraft
  extends Omit<PackageRule, "entryPrice" | "primaryMonthlyPrice"> {
  entryPrice: string;
  primaryMonthlyPrice: string;
}
/** Editor-only schedule card (not sent to API; compiled into timeRules on save). */
export interface PackageAccessWindowDraft {
  days: Day[];
  start: string;
  end: string;
}
export interface PolicyDraft extends Omit<MembershipPolicy, "packages"> {
  packages: PackageDraft[];
  /**
   * Source of truth while editing package hours. Round-tripping only through
   * compiled timeRules merges identical/overlapping cards and makes "Add range"
   * look like the new row vanished.
   */
  packageWindows?: Partial<Record<Tier, PackageAccessWindowDraft[]>>;
  /** Edited subcategory prices only, keyed "categoryId:packageId"; saved apart from the policy. */
  categoryPrices?: Record<string, string>;
}
export interface NotificationContent {
  title: string;
  body: string;
}
export type NotificationTexts = Record<NoticeLanguage, NotificationContent>;
export interface PolicyUpdate {
  policy: MembershipPolicy;
  notifySubscribers: boolean;
  notification?: NotificationTexts;
}
export interface Subscriber {
  userId: number;
  fullName: string;
  phone: string | null;
  subscriptionId: number;
  packageId: number;
  packageName: string;
  selectedAt: string;
  expiresAt: string;
  cycleVisits: number;
}
export interface SubscriberPage {
  content: Subscriber[];
  total: number;
  page: number;
  size: number;
}
export interface AccessWindow {
  days: Day[];
  start: string;
  end: string;
  priceTier: Tier;
  entryPrice: number;
  primaryMonthlyPrice: number | null;
}
export interface PrimaryGymStatus {
  subscriptionId: number;
  packageId: number;
  cycle: { start: string; end: string };
  gymId: number | null;
  gymName: string | null;
  selectedAt: string | null;
  source: string | null;
  expiresAt: string | null;
  primaryVisits: number;
  primaryLimit: number;
  generalVisits: number;
  generalLimit: number;
  canChange: boolean;
  accessibleHours: AccessWindow[];
  history: {
    id: number;
    gymId: number;
    gymName: string;
    selectedAt: string;
    endedAt: string | null;
    source: string;
    endReason: string | null;
    /** Admin who made an ADMIN selection (newer rows only). */
    selectedBy?: number | null;
    selectedByName?: string | null;
  }[];
}
export interface MembershipQuote {
  gymId: number;
  gymName: string;
  primaryEnabled: boolean;
  allowed: boolean;
  reason: string | null;
  entryPrice: number;
  primaryMonthlyPrice: number | null;
  accessWindows: AccessWindow[];
}
export interface WorkingHours {
  generalWorkHours?: {
    period: string;
    from?: string | number[];
    to?: string | number[];
    fromTime?: string;
    toTime?: string;
  }[];
  restDays?: (string | { period: string })[];
}
