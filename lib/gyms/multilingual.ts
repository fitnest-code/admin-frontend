import type {
  CategoryDetailV3,
  ContentLocale,
  GymCreateStep6SubscriptionRequestV2,
  GymCreateStep6SubscriptionRequestV3,
  GymStep1PayloadV3,
  LocalizedServiceNameRequest,
} from "@/lib/types/gym";

/**
 * Pure helpers for the V3 gym wizard. The UI language (i18n store) is not the same thing as the
 * language of admin-written content, so every translatable field keeps its own AZ/EN/RU values.
 * AZ is always the base value on the entity row; blank EN/RU values are omitted so reads fall back to AZ.
 */
export const CONTENT_LOCALES: readonly ContentLocale[] = ["AZ", "EN", "RU"];
export type LocalizedTextMap = Record<ContentLocale, string>;

export const EMPTY_LOCALIZED_TEXT: LocalizedTextMap = { AZ: "", EN: "", RU: "" };

export type CustomServiceTranslation = { nameEn?: string; nameRu?: string };
export type CustomServiceTranslationMap = Record<string, CustomServiceTranslation>;

export function cleanText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function localeKey(value: string): string {
  return cleanText(value).toLocaleLowerCase();
}

/** Hydrate a text map from persisted V3 fields, then fall back to legacy AZ-only values. */
export function toLocalizedTextMap(
  ...sources: Array<Partial<Record<ContentLocale, string | null | undefined>> | null | undefined>
): LocalizedTextMap {
  const result: LocalizedTextMap = { ...EMPTY_LOCALIZED_TEXT };
  for (const source of sources) {
    if (!source) continue;
    for (const locale of CONTENT_LOCALES) {
      if (!result[locale]) result[locale] = cleanText(source[locale]);
    }
  }
  return result;
}

/** Convert wizard text maps to V3 category description fields. */
export function localizedDescription(text: LocalizedTextMap) {
  const description = cleanText(text.AZ);
  const en = cleanText(text.EN);
  const ru = cleanText(text.RU);
  return {
    description,
    ...(en ? { descriptionEn: en } : {}),
    ...(ru ? { descriptionRu: ru } : {}),
  };
}

/** Convert wizard text maps to a free-written service name request. */
export function localizedName(
  name: string,
  translation: CustomServiceTranslation = {},
): LocalizedServiceNameRequest {
  const en = cleanText(translation.nameEn);
  const ru = cleanText(translation.nameRu);
  return {
    name: cleanText(name),
    ...(en ? { nameEn: en } : {}),
    ...(ru ? { nameRu: ru } : {}),
  };
}

export interface Step1FormState {
  name: string;
  phone: string;
  email: string | null;
  hasSubcategories: boolean;
  lessonTypeIds: number[];
  mainCategoryId: number | null;
  about: LocalizedTextMap;
  subCategories: Array<{
    categoryId: number | null;
    phone: string;
    about: LocalizedTextMap;
  }>;
}

/** Wizard step 1 state -> V3 payload. `normalizePhone` is injected to keep this module DOM-free. */
export function buildStep1PayloadV3(
  form: Step1FormState,
  normalizePhone: (value: string) => string = cleanText,
): GymStep1PayloadV3 {
  const mainCategoryDetails: CategoryDetailV3[] = form.mainCategoryId
    ? [
        {
          categoryId: form.mainCategoryId,
          phone: normalizePhone(form.phone),
          ...localizedDescription(form.about),
        },
      ]
    : [];

  const subCategoryDetails: CategoryDetailV3[] = form.subCategories
    .filter((block) => block.categoryId !== null)
    .map((block) => ({
      categoryId: block.categoryId as number,
      phone: normalizePhone(block.phone),
      ...localizedDescription(block.about),
    }));

  return {
    mainCategoryDetails,
    subCategoryDetails,
    hasSubcategories: form.hasSubcategories,
    name: cleanText(form.name),
    ...localizedDescription(form.about),
    phone: normalizePhone(form.phone),
    email: cleanText(form.email) || null,
    lessonTypeIds: [...form.lessonTypeIds],
  };
}

/**
 * Accepts both the legacy `string[]` shape (persisted V2 drafts) and the V3 object shape.
 * Missing translations are filled from the in-memory registry keyed by the lowercase AZ name.
 */
export function normalizeCustomServices(
  value: unknown,
  translations: CustomServiceTranslationMap = {},
): LocalizedServiceNameRequest[] {
  if (!Array.isArray(value)) return [];

  return value
    .map((entry) => {
      if (typeof entry === "string") {
        return localizedName(entry, translations[localeKey(entry)]);
      }
      if (entry && typeof entry === "object" && "name" in entry) {
        const item = entry as LocalizedServiceNameRequest;
        const fallback = translations[localeKey(item.name)] ?? {};
        return localizedName(item.name, {
          nameEn: cleanText(item.nameEn) || cleanText(fallback.nameEn),
          nameRu: cleanText(item.nameRu) || cleanText(fallback.nameRu),
        });
      }
      return null;
    })
    .filter((item): item is LocalizedServiceNameRequest => item !== null && item.name.length > 0);
}

export interface CreateCompleteInput {
  step1: { mainCategoryDetails: any[]; subCategoryDetails: any[]; description?: string; [key: string]: any };
  step2: any[];
  step3: any;
  step4: any;
  step5: any;
  step6: { subscriptions: any[]; [key: string]: any };
  step7: { admins: any[]; [key: string]: any };
}

const withoutKeys = (value: any, keys: string[]) => {
  const copy = { ...value };
  keys.forEach((key) => delete copy[key]);
  return copy;
};

const withLocalizedDescription = (detail: any) => ({
  // Drop persisted EN/RU keys first — a blank translation must not leak into the V3 payload.
  ...withoutKeys(detail, ["descriptionEn", "descriptionRu"]),
  ...localizedDescription(
    toLocalizedTextMap({
      AZ: detail?.description,
      EN: detail?.descriptionEn,
      RU: detail?.descriptionRu,
    }),
  ),
});

const toV3Subscription = (sub: GymCreateStep6SubscriptionRequestV2 | GymCreateStep6SubscriptionRequestV3) => {
  const customServices = normalizeCustomServices((sub as any)?.customServices);
  return {
    ...withoutKeys(sub, ["customServices"]),
    ...(customServices.length > 0 ? { customServices } : {}),
  };
};

/**
 * One JSON payload builder shared by the V2 and V3 create-complete hooks.
 * `localized: false` keeps the exact legacy shape, so the old endpoint is untouched.
 */
export function buildCreateCompleteJson(
  data: CreateCompleteInput,
  options: { localized?: boolean } = {},
): Record<string, unknown> {
  const localized = options.localized === true;
  const step1 = data.step1 as Record<string, any>;
  const json: Record<string, unknown> = {
    mainCategoryDetails: localized
      ? step1.mainCategoryDetails?.map(withLocalizedDescription)
      : step1.mainCategoryDetails,
    subCategoryDetails: localized
      ? step1.subCategoryDetails?.map(withLocalizedDescription)
      : step1.subCategoryDetails,
    hasSubcategories: step1.hasSubcategories,
    name: step1.name,
    phone: step1.phone,
    description: step1.description,
    email: step1.email,
    lessonTypeIds: step1.lessonTypeIds,
    trainers: (data.step2 ?? []).map((t: any) => ({
      name: t.name,
      surname: t.surname,
      professionId: t.professionId,
      email: t.email,
      phone: t.phone,
      lessonTypeIds: t.lessonTypeIds?.join(",") || "",
    })),
    generalWorkHours: data.step3.generalWorkHours,
    workHoursWoman: data.step3.workHoursWoman,
    workHoursMan: data.step3.workHoursMan,
    restDays: data.step3.restDays,
    latitude: data.step4.lat,
    longitude: data.step4.lng,
    city: data.step4.city || undefined,
    rayon: data.step4.rayon || undefined,
    addressText: data.step4.address || undefined,
    roomNames: (data.step5?.rooms ?? []).map((r: any) => r.name),
    roomCategoryIds: (data.step5?.rooms ?? []).map((r: any) => r.categoryId),
    subscriptions: localized
      ? data.step6.subscriptions?.map(toV3Subscription)
      : data.step6.subscriptions,
    admins: data.step7.admins,
  };

  if (localized) {
    const en = cleanText(step1.descriptionEn);
    const ru = cleanText(step1.descriptionRu);
    if (en) json.descriptionEn = en;
    if (ru) json.descriptionRu = ru;
  }

  return json;
}

/** Multipart parts are identical for V2/V3: only the JSON `data` part differs. */
export function appendGymFiles(formData: FormData, data: CreateCompleteInput) {
  const step5 = data.step5;
  if (step5?.cover) {
    formData.append("coverPhoto", step5.cover);
  }
  if (step5?.categoryCovers) {
    step5.categoryCovers.forEach((cc: any) => {
      formData.append("categoryCovers", cc.file);
      formData.append("categoryCoverCategoryIds", String(cc.categoryId));
    });
  }
  // Trainer photos are appended in the same order as `trainers`; room photos match `roomNames`.
  (data.step2 ?? []).forEach((t: any) => {
    if (t.photo) formData.append("trainerPhotos", t.photo);
  });
  (step5?.rooms ?? []).forEach((r: any) => {
    formData.append("roomPhotos", r.file);
  });
  (data.step6?.serviceIcons ?? []).forEach((file: File) => {
    formData.append("serviceIcons", file);
  });
}
