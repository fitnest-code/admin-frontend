const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");

// Same lightweight TypeScript hook as membership-policy.test.cjs — no DOM/React needed here.
const root = path.join(__dirname, "..");
const originalResolve = Module._resolveFilename;
Module._resolveFilename = function (request, parent, isMain, options) {
  if (request.startsWith("@/")) request = path.join(root, request.slice(2));
  return originalResolve.call(this, request, parent, isMain, options);
};
require.extensions[".ts"] = (module, filename) =>
  module._compile(
    ts.transpileModule(fs.readFileSync(filename, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2020,
      },
    }).outputText,
    filename,
  );

const {
  appendGymFiles,
  buildCreateCompleteJson,
  buildStep1PayloadV3,
  localizedName,
  normalizeCustomServices,
  toLocalizedTextMap,
} = require("../lib/gyms/multilingual");
const { buildVersionedApiPath } = require("../lib/gyms/api-paths");

test("V3 step1 payload keeps shared fields and omits blank EN/RU text", () => {
  const payload = buildStep1PayloadV3(
    {
      name: "  FitNest  ",
      phone: "+994501234567",
      email: "   ",
      hasSubcategories: true,
      lessonTypeIds: [7, 8],
      mainCategoryId: 10,
      about: { AZ: "AZ mətn", EN: "EN text", RU: "   " },
      subCategories: [
        {
          categoryId: 20,
          phone: "+994501111111",
          about: { AZ: "Kateqoriya AZ", EN: "", RU: "Категория RU" },
        },
        {
          categoryId: null,
          phone: "",
          about: { AZ: "ignored", EN: "ignored", RU: "ignored" },
        },
      ],
    },
    (value) => `normalized:${value}`,
  );

  assert.deepEqual(payload, {
    mainCategoryDetails: [
      {
        categoryId: 10,
        phone: "normalized:+994501234567",
        description: "AZ mətn",
        descriptionEn: "EN text",
      },
    ],
    subCategoryDetails: [
      {
        categoryId: 20,
        phone: "normalized:+994501111111",
        description: "Kateqoriya AZ",
        descriptionRu: "Категория RU",
      },
    ],
    hasSubcategories: true,
    name: "FitNest",
    description: "AZ mətn",
    descriptionEn: "EN text",
    phone: "normalized:+994501234567",
    email: null,
    lessonTypeIds: [7, 8],
  });
  assert.ok(!("descriptionRu" in payload));
  assert.ok(!("nameEn" in payload));
  assert.ok(!("address" in payload));
});

test("localized name omits blank translations and falls back for legacy string[] drafts", () => {
  assert.deepEqual(localizedName("  Pilates  ", { nameEn: " ", nameRu: "Пилатес" }), {
    name: "Pilates",
    nameRu: "Пилатес",
  });

  const translations = {
    pilates: { nameEn: "Pilates EN", nameRu: "Пилатес" },
  };
  assert.deepEqual(normalizeCustomServices(["Pilates", "  "], translations), [
    { name: "Pilates", nameEn: "Pilates EN", nameRu: "Пилатес" },
  ]);
  assert.deepEqual(
    normalizeCustomServices([{ name: "Pilates", nameEn: "", nameRu: "" }], translations),
    [{ name: "Pilates", nameEn: "Pilates EN", nameRu: "Пилатес" }],
  );
  assert.deepEqual(toLocalizedTextMap({ AZ: "AZ only" }), { AZ: "AZ only", EN: "", RU: "" });
});

function buildCompleteData() {
  const file = () => new File(["x"], "x.png", { type: "image/png" });
  return {
    step1: {
      mainCategoryDetails: [
        {
          categoryId: 1,
          phone: "+994501234567",
          description: "Gym AZ",
          descriptionEn: "Gym EN",
          descriptionRu: "   ",
        },
      ],
      subCategoryDetails: [
        {
          categoryId: 2,
          phone: "+994501111111",
          description: "Sub AZ",
          descriptionEn: "",
          descriptionRu: "Sub RU",
        },
      ],
      hasSubcategories: true,
      name: "FitNest",
      description: "Gym AZ",
      descriptionEn: "Gym EN",
      descriptionRu: "   ",
      phone: "+994501234567",
      email: "gym@fitnest.az",
      lessonTypeIds: [7, 8],
    },
    step2: [
      {
        name: "Trainer",
        surname: "One",
        professionId: "3",
        email: "trainer@fitnest.az",
        phone: "+994502222222",
        lessonTypeIds: [7, 8],
        photo: file(),
      },
    ],
    step3: {
      generalWorkHours: [{ day: "Mon" }],
      workHoursWoman: [],
      workHoursMan: [],
      restDays: ["Sun"],
    },
    step4: {
      cityId: 1,
      city: "Bakı",
      rayon: "Mərkəz",
      address: "Ünvan 1",
      lat: 40.1,
      lng: 49.1,
    },
    step5: {
      cover: file(),
      categoryCovers: [{ file: file(), categoryId: 1 }],
      rooms: [{ name: "Zal 1", file: file(), categoryId: 1 }],
    },
    step6: {
      subscriptions: [
        {
          packageId: 3,
          categoryId: 1,
          dailyPrice: 10,
          supportedServicesId: [5],
          customServices: ["Pilates"],
        },
      ],
      serviceIcons: [file()],
    },
    step7: { admins: [{ name: "Admin" }] },
  };
}

test("create-complete V2 payload stays byte-for-byte compatible", () => {
  const data = buildCompleteData();
  const legacy = buildCreateCompleteJson(data);

  assert.deepEqual(legacy, {
    mainCategoryDetails: data.step1.mainCategoryDetails,
    subCategoryDetails: data.step1.subCategoryDetails,
    hasSubcategories: true,
    name: "FitNest",
    phone: "+994501234567",
    description: "Gym AZ",
    email: "gym@fitnest.az",
    lessonTypeIds: [7, 8],
    trainers: [
      {
        name: "Trainer",
        surname: "One",
        professionId: "3",
        email: "trainer@fitnest.az",
        phone: "+994502222222",
        lessonTypeIds: "7,8",
      },
    ],
    generalWorkHours: [{ day: "Mon" }],
    workHoursWoman: [],
    workHoursMan: [],
    restDays: ["Sun"],
    latitude: 40.1,
    longitude: 49.1,
    city: "Bakı",
    rayon: "Mərkəz",
    addressText: "Ünvan 1",
    roomNames: ["Zal 1"],
    roomCategoryIds: [1],
    subscriptions: data.step6.subscriptions,
    admins: [{ name: "Admin" }],
  });
  assert.ok(!("descriptionEn" in legacy));
  assert.ok(!("descriptionRu" in legacy));
});

test("create-complete V3 adds only translated free text to the same payload", () => {
  const data = buildCompleteData();
  const legacy = buildCreateCompleteJson(data);
  const localized = buildCreateCompleteJson(data, { localized: true });

  assert.deepEqual(localized.mainCategoryDetails, [
    {
      categoryId: 1,
      phone: "+994501234567",
      description: "Gym AZ",
      descriptionEn: "Gym EN",
    },
  ]);
  assert.deepEqual(localized.subCategoryDetails, [
    {
      categoryId: 2,
      phone: "+994501111111",
      description: "Sub AZ",
      descriptionRu: "Sub RU",
    },
  ]);
  assert.equal(localized.descriptionEn, "Gym EN");
  assert.ok(!("descriptionRu" in localized));
  assert.deepEqual(localized.subscriptions, [
    {
      packageId: 3,
      categoryId: 1,
      dailyPrice: 10,
      supportedServicesId: [5],
      customServices: [{ name: "Pilates" }],
    },
  ]);

  for (const key of [
    "name",
    "phone",
    "email",
    "lessonTypeIds",
    "trainers",
    "latitude",
    "longitude",
    "city",
    "rayon",
    "addressText",
    "roomNames",
    "roomCategoryIds",
    "admins",
  ]) {
    assert.deepEqual(localized[key], legacy[key], `${key} must not be translated`);
  }
});

test("multipart file parts keep their original order for V2 and V3", () => {
  const formData = new FormData();
  appendGymFiles(formData, buildCompleteData());
  assert.deepEqual(Array.from(formData.keys()), [
    "coverPhoto",
    "categoryCovers",
    "categoryCoverCategoryIds",
    "trainerPhotos",
    "roomPhotos",
    "serviceIcons",
  ]);
});

test("versioned proxy path helper only changes the version segment", () => {
  assert.equal(
    buildVersionedApiPath("v3", ["admin", "gyms", "create-complete"]),
    "/api/v3/admin/gyms/create-complete",
  );
  assert.equal(buildVersionedApiPath("v2", ["", "admin", "gyms"]), "/api/v2/admin/gyms");
});
