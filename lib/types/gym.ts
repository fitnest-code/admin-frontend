interface TrainerState {
  gymId: number | null;
  setGymId: (id: number) => void;
  resetGym: () => void;
}

export interface ITrainerPayload {
  id: number;
  names: string[];
  surnames: string[];
  professionIds: number[];
  emails: string[];
  phones: string[];
  photos: File[];
  lessonTypesPerTrainer?: string[];
}

export interface IProfession {
  id: number;
  name: string;
}

export interface ITrainer {
  trainer_id: string;
  name: string;
  surname: string;
  profession: IProfession;
  picture: string;
  phone: string;
  email: string;
  lessonTypeIds?: number[];
  categoryIds?: number[];
}

export interface ITrainersResponse {
  items: ITrainer[];
  total: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface TrainerRequest {
  name: string;
  surname: string;
  professionId: number;
  phone: string;
  email: string;
  photo?: File;
  lessonTypeIds?: number[];
}


export interface GymStep1Data {
  categoryId: number | null
  name: string
  description: string
  phone: string
  email: string | null
}

interface GymStore {
  step1: GymStep1Data
  gymId: string | null
  setStep1: (data: Partial<GymStep1Data>) => void
  setGymId: (id: string) => void
}

export interface Category {
  id: number
  name: string
  photoUrl: string
  iconUrl: string
  lessonTypes?: { id: number; name: string }[]
}

export interface CategoriesResponse {
  items: Category[]
  total: number
  page: number
  pageSize: number
}

export interface GymStep1Response {
  gymId: number
}

export interface GymStep1Payload {
  categoryId: number
  name: string
  description: string
  phone: string
  email: string | null
  lessonTypeIds: number[]
}

export interface SupportedServiceResponse {
  id: number
  name: string
  gymId?: number
  iconImageUrl?: string
  iconUrl?: string
}

export interface SupportedServiceRequest {
  name: string
  gymId?: number
}

export interface GymCreateStep6SubscriptionRequest {
  packageId: number
  dailyPrice: number
  supportedServicesId: number[]
  customServices?: string[]
}

export interface GymCreateStep6Request {
  subscriptions: GymCreateStep6SubscriptionRequest[]
  serviceIcons?: File[]
}

export interface GymAdminCreateRequest {
  name: string
  surname: string
  phoneNumber: string
  email: string
  password: string
}

export interface GymCreateStep7Request {
  admins: GymAdminCreateRequest[]
}

export interface GymEntranceHistoryAdminResponse {
  id: number
  userId: number
  firstName: string
  lastName: string
  phone: string
  scanDateTime: string
  status: string
  reason: string | null
  amount: number
  profilePhotoUrl?: string
  categoryName?: string | null
}

export interface GymAnalyticsResponse {
  totalProfit: number
  successfulScans: number
  failedScans: number
  history: {
    items: GymEntranceHistoryAdminResponse[]
    total: number
    page: number
    pageSize: number
  }
}

export interface RoomImageDto {
  id: number
  name: string
  imageUrl: string
}

export interface GymWorkHourResponse {
  period: string
  from: string
  to: string
}

export interface RestDayRequest {
  period: string
}

export interface GymInfoAdminResponse {
  id: number
  categoryId: number
  categoryName: string
  name: string
  description: string
  coverImageUrl: string
  rooms: RoomImageDto[]
  phone: string
  email: string
  city: string
  address: string
  latitude: number
  longitude: number
  status?: string
  createdAt: string
  lessonTypes?: { id: number; name: string }[]
}

export interface GymPlanBenefitAdminResponse {
  id: number
  name: string
  iconImageUrl?: string
}

export interface GymPlanItemAdminResponse {
  packageId: number
  packageName: string
  dailyPrice: number
  benefits: GymPlanBenefitAdminResponse[]
}

export interface GymSubscriptionsAdminResponse {
  gymId: number
  subscriptions: GymPlanItemAdminResponse[]
}

export interface GymInfoUpdateRequest {
  categoryId: number
  name: string
  description: string
  phone: string
  email: string
  city: string
  address: string
  latitude: number
  longitude: number
}

// V2 Interfaces
export interface CategoryDetail {
  categoryId: number;
  phone: string;
  description: string;
}

/** Content languages supported by the V3 gym wizard (UI locale is separate). */
export type ContentLocale = "AZ" | "EN" | "RU"

/** V3 category free text: AZ stays on the entity, EN/RU are stored as translations. */
export interface CategoryDetailV3 extends CategoryDetail {
  descriptionEn?: string;
  descriptionRu?: string;
}

/** Free-written service name: `name` is the AZ value on the service row. */
export interface LocalizedServiceNameRequest {
  name: string;
  nameEn?: string;
  nameRu?: string;
}

export interface GymStep1DataV2 {
  mainCategoryDetails: CategoryDetail[]
  subCategoryDetails: CategoryDetail[]
  hasSubcategories?: boolean
  name: string;
  description: string;
  phone: string;
  email: string | null;
}

export interface GymStep1PayloadV2 {
  mainCategoryDetails: CategoryDetail[]
  subCategoryDetails: CategoryDetail[]
  hasSubcategories: boolean
  name: string;
  description: string;
  phone: string;
  email: string | null;
  lessonTypeIds: number[]
}

export interface RoomImageDtoV2 {
  id: number
  name: string
  imageUrl: string
  categoryId: number | null
}

export interface GymDescriptionResponse {
  categoryId: number
  categoryName: string
  phone: string
  description: string
  coverImageUrl: string
}

export interface GymInfoAdminResponseV2 {
  id: number
  categories: Category[]
  mainCategories?: Category[]
  subCategories?: Category[]
  category?: Category | null
  subCategory?: Category | null
  descriptions?: GymDescriptionResponse[]
  name: string
  description: string
  coverImageUrl: string
  rooms: RoomImageDtoV2[]
  phone: string
  email: string
  city: string
  rayon?: string | null
  address: string
  latitude: number
  longitude: number
  status?: string
  createdAt: string
  lessonTypes?: { id: number; name: string }[]
}

export interface GymCreateStep6SubscriptionRequestV2 {
  packageId: number
  categoryId: number
  dailyPrice: number
  supportedServicesId: number[]
  customServices?: string[]
}

export interface GymCreateStep6RequestV2 {
  subscriptions: GymCreateStep6SubscriptionRequestV2[]
  serviceIcons?: File[]
}

// V3 Interfaces — V2 shape plus optional localized free text only.
export interface GymStep1PayloadV3 extends Omit<GymStep1PayloadV2, "mainCategoryDetails" | "subCategoryDetails"> {
  mainCategoryDetails: CategoryDetailV3[]
  subCategoryDetails: CategoryDetailV3[]
  descriptionEn?: string
  descriptionRu?: string
}

export interface GymCreateStep6SubscriptionRequestV3 extends Omit<GymCreateStep6SubscriptionRequestV2, "customServices"> {
  customServices?: LocalizedServiceNameRequest[]
}

export interface GymCreateStep6RequestV3 {
  subscriptions: GymCreateStep6SubscriptionRequestV3[]
  serviceIcons?: File[]
}

export interface GymPlanItemAdminResponseV2 {
  packageId: number
  packageName: string
  categoryId: number
  dailyPrice: number
  benefits: GymPlanBenefitAdminResponse[]
}

export interface GymSubscriptionsAdminResponseV2 {
  gymId: number
  subscriptions: GymPlanItemAdminResponseV2[]
}

export interface GymInfoUpdateRequestV2 {
  mainCategoryDetails: CategoryDetail[]
  subCategoryDetails: CategoryDetail[]
  hasSubcategories?: boolean
  name: string
  description: string
  phone: string
  email: string | null
  city: string
  rayon?: string | null
  address: string
  latitude: number
  longitude: number
  altitude: number | null
}