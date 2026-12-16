export type CustomerStatus = 'ACTIVE' | 'INACTIVE' | 'DELETED' | 'BLOCKED' | 'BANNED' | 'SUSPENDED' | 'PENDING_REGISTRATION' | string

export type CustomerSubscriptionType = 'ALL' | 'ACTIVE' | 'FINISHED' | 'FROZEN' | 'LAST_7_DAYS' | 'CHANGED'

export interface CustomerListItem {
  id: number
  fullName: string | null
  phoneNumber?: string | null
  email?: string | null
  userStatus: CustomerStatus
  subscriptionStatus?: string | null
  role?: string | null
  gymName?: string | null
  paymentMethod?: string | null
}

export interface CustomerDetailApiResponse {
  userId: number
  fullName: string
  registrationDate: string
  platform: string
  phoneNumber: string
  email: string
  birthDate: string
  goalTitle: string
  height: number
  weight: number
  bmiIndex: number
  role?: string | null
  userStatus?: CustomerStatus | null
  status?: CustomerStatus | null
  coinBalance?: number | null
  coinAznEquivalent?: number | null
  paymentMethod?: string | null
}

export interface CustomerProfile extends CustomerListItem {
  name?: string | null
  surname?: string | null
  registeredAt?: string | null
  birthDate?: string | null
  platform?: string | null
  goal?: string | null
  height?: number | null
  weight?: number | null
  bmi?: number | null
  photoUrl?: string | null
  coinBalance?: number | null
  coinAznEquivalent?: number | null
}

export interface CustomersResponse {
  items: CustomerListItem[]
  total: number
  page: number
  pageSize: number
}

export interface GetCustomersParams {
  page?: number
  size?: number
  search?: string
  packageId?: number
  packageDuration?: number
  subscriptionStatus?: CustomerSubscriptionType
  /** Baku days, both included */
  registrationFrom?: string
  registrationTo?: string
  sort?: string
  roles?: string[]
}

export interface SubscriptionPackageName {
  id: number
  name: string
}

export interface UserStatistics {
  totalUsers: number
  usersWithLast7Days: number
  finishedSubscriptions: number
  activeSubscriptions: number
  frozenSubscriptions: number
  /** Combined distinct count, kept for backward compatibility. */
  activeOrFrozenSubscriptions: number
}

export interface QrHistoryItem {
  dateTime: string
  gymName: string
  status: string
  failedReason?: string
  platform: string
}

export interface UserPaymentHistoryItem {
  transactionId?: string
  orderId?: string
  rrn?: string
  bankIdField?: 'transactionId' | 'orderId' | null
  dateTime: string
  amount: string
  paymentMethod: string
  status: string
}

export interface CustomerCurrentSubscription {
  subscriptionId?: number
  packageId: number
  packageName: string
  optionId: number
  optionDuration: number
  price: number
  discountedPrice: number
  startDate: string
  endDate: string
  totalEntryLimit: number
  userRemainingLimit: number
  status?: string
  currentlyFrozen?: boolean
  activeFreezeId?: number | null
  frozenAt?: string | null
  unfreezesAt?: string | null
  totalFreezeDays?: number
  consumedFreezeDays?: number
  reservedFreezeDays?: number
  availableFreezeDays?: number
  canFreeze?: boolean
  paymentMethod?: string | null
}
