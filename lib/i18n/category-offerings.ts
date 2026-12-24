"use client";

import { useI18nStore } from "@/lib/i18n";

const az = {
  emptyCategories:
    "Bu zalda kateqoriya yoxdur. Əvvəlcə Zal məlumatlarında əlavə edin.",
  main: "Əsas",
  sub: "Alt",
  allServices: "Bütün xidmətlər",
  allServicesHint:
    "Bir girişlə zalın bütün zonaları. Zala ödənilən ayrıca qiymətdir, limitdən 1 giriş çıxılır.",
  allServicesPrice: "Qiymət",
  allServicesPackages: "Hansı paketlərə görünür",
  allServicesEmpty: "Boş saxlasanız, seçim müştəriyə göstərilmir.",
  visible: "Müştəriyə görünür",
  hidden: "Müştəriyə görünmür",
  hours: "İş saatları",
  hoursTitle: "Kateqoriya iş saatları",
  hoursSubtitle:
    "Kateqoriya üçün ayrıca saatlar. Boş saxlanılsa, zalın ümumi saatları keçərlidir.",
  hoursRowHint: "Saatları dəyiş",
  editHours: "Saatları dəyiş",
  save: "Yadda saxla",
  cancel: "Ləğv et",
  saving: "Saxlanılır…",
  saved: "Yadda saxlanıldı",
  saveFailed: "Yadda saxlamaq mümkün olmadı.",
  loading: "Yüklənir…",
  failed: "Məlumatları yükləmək mümkün olmadı.",
  hoursHelp:
    "Boş saxlayıb yadda saxlasanız, zalın ümumi iş saatları istifadə olunur.",
  clearHours: "Saatları təmizlə",
  analyticsTitle: "Kateqoriya üzrə girişlər",
  analyticsSubtitle:
    "QR seçiminə görə girişlər. Kateqoriya seçilmədən baş vermiş skanlar ayrıca göstərilir.",
  category: "Kateqoriya",
  okScans: "Uğurlu",
  failScans: "Uğursuz",
  revenue: "Məbləğ",
  legacy: "Kateqoriya seçilmədən baş vermiş skanlar",
  total: "Cəmi",
  noAnalytics: "Bu dövr üçün kateqoriya məlumatı yoxdur.",
  days: {
    MONDAY: "B.e",
    TUESDAY: "Ç.a",
    WEDNESDAY: "Ç",
    THURSDAY: "C.a",
    FRIDAY: "C",
    SATURDAY: "Ş",
    SUNDAY: "B",
  } as Record<string, string>,
};

const en: typeof az = {
  emptyCategories: "This gym has no categories yet. Add them under Gym info.",
  main: "Main",
  sub: "Sub",
  allServices: "All services",
  allServicesHint:
    "One entry to every zone of the gym. A separate price paid to the gym; it uses 1 visit.",
  allServicesPrice: "Price",
  allServicesPackages: "Packages that see it",
  allServicesEmpty: "Leave empty to hide this choice from customers.",
  visible: "Visible to customers",
  hidden: "Hidden from customers",
  hours: "Work hours",
  hoursTitle: "Category work hours",
  hoursSubtitle:
    "Optional hours for a category. Empty means the gym work hours apply.",
  hoursRowHint: "Edit hours",
  editHours: "Edit hours",
  save: "Save",
  cancel: "Cancel",
  saving: "Saving…",
  saved: "Saved",
  saveFailed: "Could not save changes.",
  loading: "Loading…",
  failed: "Failed to load data.",
  hoursHelp: "Save empty to use the gym work hours.",
  clearHours: "Clear hours",
  analyticsTitle: "Entries by category",
  analyticsSubtitle:
    "Entries by QR category. Scans without a category are listed separately.",
  category: "Category",
  okScans: "Successful",
  failScans: "Failed",
  revenue: "Revenue",
  legacy: "Scans without a category",
  total: "Total",
  noAnalytics: "No category data for this period.",
  days: {
    MONDAY: "Mon",
    TUESDAY: "Tue",
    WEDNESDAY: "Wed",
    THURSDAY: "Thu",
    FRIDAY: "Fri",
    SATURDAY: "Sat",
    SUNDAY: "Sun",
  },
};

const ru: typeof az = {
  emptyCategories:
    "У зала пока нет категорий. Добавьте их во вкладке «Информация».",
  main: "Основная",
  sub: "Под",
  allServices: "Все услуги",
  allServicesHint:
    "Все зоны зала за один вход. Отдельная цена для зала, списывается 1 вход.",
  allServicesPrice: "Цена",
  allServicesPackages: "Каким пакетам видно",
  allServicesEmpty: "Если оставить пустым, клиент не увидит этот вариант.",
  visible: "Видно клиенту",
  hidden: "Не видно клиенту",
  hours: "Часы работы",
  hoursTitle: "Часы категорий",
  hoursSubtitle:
    "Отдельные часы для категории. Пусто значит общие часы зала.",
  hoursRowHint: "Изменить часы",
  editHours: "Изменить часы",
  save: "Сохранить",
  cancel: "Отмена",
  saving: "Сохранение…",
  saved: "Сохранено",
  saveFailed: "Не удалось сохранить.",
  loading: "Загрузка…",
  failed: "Не удалось загрузить данные.",
  hoursHelp: "Пустой список при сохранении использует общие часы зала.",
  clearHours: "Очистить часы",
  analyticsTitle: "Входы по категориям",
  analyticsSubtitle:
    "Входы по категории QR. Сканы без выбора категории показаны отдельно.",
  category: "Категория",
  okScans: "Успешно",
  failScans: "Ошибки",
  revenue: "Сумма",
  legacy: "Сканы без выбора категории",
  total: "Итого",
  noAnalytics: "Нет данных по категориям за этот период.",
  days: {
    MONDAY: "Пн",
    TUESDAY: "Вт",
    WEDNESDAY: "Ср",
    THURSDAY: "Чт",
    FRIDAY: "Пт",
    SATURDAY: "Сб",
    SUNDAY: "Вс",
  },
};

export type CategoryOfferingsCopy = typeof az;

export function useCategoryOfferingsCopy(): CategoryOfferingsCopy {
  const locale = useI18nStore((s) => s.locale);
  return { AZ: az, EN: en, RU: ru }[locale];
}
