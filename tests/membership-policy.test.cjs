const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");
const root = path.join(__dirname, "..");
const originalResolve = Module._resolveFilename;
Module._resolveFilename = function (request, parent, isMain, options) {
  if (request.startsWith("@/"))
    request = path.join(root, request.slice(2));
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
  importLegacy,
  fromDraft,
  toDraft,
  defaultRules,
  validatePolicy,
  disabledPackageIds,
  formatMembershipEndDate,
  workMinutes,
  minute,
  effectiveEndMinute,
  tierAdmitted,
  decomposeTimeRules,
  normalizePackageWindows,
  compileTimeRules,
  setPackageWindows,
  cleanMoney,
  withEntryPrice,
  withMonthlyPrice,
} = require("../lib/membership/policy.ts");
const { TIERS, DAYS } = require("../lib/types/membership.ts");
const names = TIERS.map((name, i) => ({ name, id: (i + 1) * 10 }));
const hours = {
  generalWorkHours: DAYS.map((period) => ({
    period,
    from: "00:01",
    to: "23:59",
  })),
  restDays: [],
};
function draft() {
  return {
    version: 4,
    timeRulesEnabled: true,
    packages: TIERS.map((tier, i) => ({
      tier,
      packageId: (i + 1) * 10,
      included: i < 2,
      primaryEnabled: i < 2,
      entryPrice: i === 0 ? "4" : "6",
      primaryMonthlyPrice: i === 0 ? "50" : "60",
      categories: [],
    })),
    timeRules: [
      {
        days: [...DAYS],
        start: "00:01",
        end: "16:59",
        allowedTiers: [...TIERS],
        priceTier: "BRONZE",
      },
      {
        days: [...DAYS],
        start: "17:00",
        end: "23:59",
        allowedTiers: TIERS.slice(1),
        priceTier: "SILVER",
      },
    ],
  };
}
test("resolves real package IDs and preserves a zero legacy price", () => {
  const d = importLegacy(names, [
    {
      packageId: 10,
      packageName: "Bronze",
      dailyPrice: 0,
      benefits: [{ name: "Pool" }],
    },
  ]);
  assert.equal(d.packages[0].packageId, 10);
  assert.equal(d.packages[0].entryPrice, "0");
  assert.deepEqual(d.packages[0].categories, ["Pool"]);
  assert.equal(d.packages[0].primaryEnabled, false);
});
test("does not fabricate missing IDs", () => {
  assert.equal(importLegacy(names.slice(0, 3), []), null);
});
test("valid 16:59/17:00 ranges cover inclusive working minutes", () => {
  assert.deepEqual(validatePolicy(draft(), hours), []);
});
test("equal endpoints are overlapping", () => {
  const d = draft();
  d.timeRules[0].end = "17:00";
  assert.ok(validatePolicy(d, hours).some((i) => i.code === "overlap"));
});
test("work-hour gaps are allowed; outside work hours is coverage error", () => {
  const d = draft();
  d.timeRules[0].end = "16:58";
  assert.deepEqual(
    validatePolicy(d, hours).filter((i) => i.code === "coverage"),
    [],
  );
  d.timeRules[0].start = "00:00";
  assert.ok(validatePolicy(d, hours).some((i) => i.code === "coverage"));
});

test("decompose/normalize/compile round-trips and merges adjacent silver cards", () => {
  const rules = [
    {
      days: ["MONDAY"],
      start: "09:00",
      end: "12:00",
      allowedTiers: ["SILVER"],
      priceTier: "SILVER",
    },
    {
      days: ["MONDAY"],
      start: "12:01",
      end: "15:00",
      allowedTiers: ["SILVER"],
      priceTier: "SILVER",
    },
    {
      days: ["TUESDAY"],
      start: "09:00",
      end: "15:00",
      allowedTiers: ["SILVER"],
      priceTier: "SILVER",
    },
  ];
  const silver = normalizePackageWindows(decomposeTimeRules(rules).SILVER);
  assert.equal(silver.length, 1);
  assert.deepEqual(silver[0].days, ["MONDAY", "TUESDAY"]);
  assert.equal(silver[0].start, "09:00");
  assert.equal(silver[0].end, "15:00");
  const compiled = compileTimeRules({ SILVER: silver });
  assert.equal(compiled.length, 1);
  assert.deepEqual(compiled[0].allowedTiers, ["SILVER"]);
  assert.deepEqual(compiled[0].days, ["MONDAY", "TUESDAY"]);
});

test("setPackageWindows preserves other tiers when editing silver", () => {
  const d = draft();
  const next = setPackageWindows(d, "SILVER", [
    { days: ["WEDNESDAY"], start: "10:00", end: "11:00" },
  ]);
  const windows = decomposeTimeRules(next.timeRules);
  assert.deepEqual(windows.SILVER[0].days, ["WEDNESDAY"]);
  assert.ok(windows.BRONZE.some((w) => w.start === "00:01"));
});
test("entry price rejects negative and excessive decimal precision", () => {
  for (const price of ["-1", "4.123", "Infinity", ""]) {
    const d = draft();
    d.packages[0].entryPrice = price;
    assert.ok(validatePolicy(d, hours).some((i) => i.code === "price"));
  }
});
test("free access is valid and zero survives API round trip", () => {
  const d = draft();
  d.packages[0].entryPrice = "0";
  d.packages[0].primaryMonthlyPrice = "0";
  assert.deepEqual(validatePolicy(d, hours), []);
  assert.equal(toDraft(fromDraft(d)).packages[0].primaryMonthlyPrice, "0");
});
test("time price tier cannot admit a lower package", () => {
  const d = draft();
  d.timeRules[1].allowedTiers.push("BRONZE");
  assert.ok(validatePolicy(d, hours).some((i) => i.code === "tier"));
});
test("monthly rates are required for primary access", () => {
  const d = draft();
  d.packages[0].primaryMonthlyPrice = "";
  assert.ok(validatePolicy(d, hours).some((i) => i.code === "monthly"));
});
test("unconfigured hours prevent enabling time rules", () => {
  assert.ok(validatePolicy(draft()).some((i) => i.code === "hours"));
});
test("default rules split overnight hours and respect rest days", () => {
  const h = {
    generalWorkHours: [{ period: "MONDAY", from: "22:00", to: "02:00" }],
    restDays: [],
  };
  const r = defaultRules(h, "SILVER");
  assert.equal(r.length, 2);
  assert.equal(r[0].start, "22:00");
  assert.equal(r[1].end, "02:00");
  assert.deepEqual(r[1].days, ["TUESDAY"]);
  assert.ok(!r[0].allowedTiers.includes("BRONZE"));
  h.restDays = ["TUESDAY"];
  assert.equal(defaultRules(h, "BRONZE").length, 1);
});
test("work hours accept backend LocalTime arrays", () => {
  const h = {
    generalWorkHours: [{ period: "MONDAY", from: [9, 0], to: [10, 0] }],
  };
  assert.equal(workMinutes(h).get("MONDAY").size, 61);
});
test("disabling Bronze includes inherited Gold and Platinum subscribers, not Silver", () => {
  const before = fromDraft(draft());
  const after = structuredClone(before);
  after.packages[0].primaryEnabled = false;
  assert.deepEqual(disabledPackageIds(before, after), [10, 30, 40]);
});
test("unchecking a package can preserve inherited primary eligibility", () => {
  const before = fromDraft(draft());
  const after = structuredClone(before);
  after.packages[1].included = false;
  after.packages[1].primaryEnabled = false;
  assert.deepEqual(disabledPackageIds(before, after), []);
});
test("first policy does not trigger disable notifications", () => {
  assert.deepEqual(disabledPackageIds(null, fromDraft(draft())), []);
});
test("case-insensitive duplicate categories are rejected", () => {
  const d = draft();
  d.packages[0].categories = ["Pool", " pool "];
  assert.ok(validatePolicy(d, hours).some((i) => i.code === "category"));
});
test("exclusive period end is displayed as previous date without browser timezone drift", () => {
  assert.equal(formatMembershipEndDate("2026-11-05T00:00:00"), "04.11.2026");
  assert.equal(formatMembershipEndDate("2026-03-01T00:00:00"), "28.02.2026");
});
test("invalid clock input is rejected", () => {
  // "9:00" normalizes to 09:00 via toTime24; reject only truly invalid values.
  for (const s of ["24:00", "09:60", ""])
    assert.ok(Number.isNaN(minute(s)));
  assert.equal(minute("9:00"), 9 * 60);
});
const {
  useMembershipEditorState,
} = require("../lib/membership/editor-state.ts");
test("canceling discard keeps the draft and does not navigate", () => {
  const store = useMembershipEditorState.getState();
  let calls = 0;
  store.setDirtyGymId(10);
  store.requestDiscard(() => calls++);
  assert.equal(useMembershipEditorState.getState().dirtyGymId, 10);
  store.cancelDiscard();
  assert.equal(calls, 0);
  assert.equal(useMembershipEditorState.getState().dirtyGymId, 10);
});
test("confirming discard runs navigation once and clears dirty state", () => {
  const store = useMembershipEditorState.getState();
  let calls = 0;
  store.setDirtyGymId(10);
  store.requestDiscard(() => calls++);
  store.confirmDiscard();
  store.confirmDiscard();
  assert.equal(calls, 1);
  assert.equal(useMembershipEditorState.getState().dirtyGymId, null);
});
test("draft memory survives a locale remount and is removed only after confirmed discard", () => {
  const store = useMembershipEditorState.getState();
  const saved = {
    draft: draft(),
    baseline: fromDraft(draft()),
    signature: "baseline",
  };
  store.setDraft(10, saved);
  store.setDirtyGymId(10);
  store.setDirtyGymId(null);
  assert.equal(useMembershipEditorState.getState().drafts[10], saved);
  store.setDirtyGymId(10);
  store.requestDiscard(() => {});
  store.cancelDiscard();
  assert.equal(useMembershipEditorState.getState().drafts[10], saved);
  store.requestDiscard(() => {});
  store.confirmDiscard();
  assert.equal(useMembershipEditorState.getState().drafts[10], undefined);
});
test("normalizes all localized catalog day names before coverage checks", () => {
  const az = [
    "Bazar ertəsi",
    "Çərşənbə axşamı",
    "Çərşənbə",
    "Cümə axşamı",
    "Cümə",
    "Şənbə",
    "Bazar",
  ];
  const ru = [
    "Понедельник",
    "Вторник",
    "Среда",
    "Четверг",
    "Пятница",
    "Суббота",
    "Воскресенье",
  ];
  for (const labels of [az, ru]) {
    const translated = {
      generalWorkHours: labels.map((period) => ({
        period,
        from: "00:01",
        to: "23:59",
      })),
      restDays: [],
    };
    assert.deepEqual(validatePolicy(draft(), translated), []);
    assert.deepEqual(defaultRules(translated, "BRONZE")[0].days, [...DAYS]);
  }
});
test("localized rest days still close overnight access", () => {
  const localized = {
    generalWorkHours: [{ period: "Понедельник", from: "22:00", to: "02:00" }],
    restDays: [{ period: "Вторник" }],
  };
  const rules = defaultRules(localized, "BRONZE");
  assert.equal(rules.length, 1);
  assert.deepEqual(rules[0].days, ["MONDAY"]);
});

test("end 00:00 after a later start means end of day; higher tiers inherit windows", () => {
  assert.equal(effectiveEndMinute(17 * 60, 0), 23 * 60 + 59);
  assert.equal(effectiveEndMinute(0, 0), 0);
  assert.equal(tierAdmitted(["BRONZE"], "SILVER"), true);
  assert.equal(tierAdmitted(["SILVER"], "BRONZE"), false);
  const d = draft();
  d.timeRules = [
    { days: [...DAYS], start: "00:01", end: "16:59", allowedTiers: ["BRONZE", "SILVER"], priceTier: "BRONZE" },
    { days: [...DAYS], start: "17:00", end: "00:00", allowedTiers: ["SILVER"], priceTier: "SILVER" },
  ];
  assert.deepEqual(validatePolicy(d, hours), []);
});

test("a typed price turns the package on and an emptied one turns it off", () => {
  const gold = draft().packages[2];
  assert.equal(withEntryPrice(gold, "7").included, true);
  assert.equal(withEntryPrice(gold, "").included, false);
  assert.equal(withMonthlyPrice(gold, "80").primaryEnabled, true);
  assert.equal(withMonthlyPrice(gold, "").primaryEnabled, false);
  assert.equal(cleanMoney("12,509x"), "12.50");
});
test("a monthly price needs an entry price in the same package", () => {
  const d = draft();
  d.packages[3] = withMonthlyPrice(withEntryPrice(d.packages[3], ""), "90");
  assert.ok(validatePolicy(d, hours).some((i) => i.code === "mainPrice" && i.tier === "PLATINUM"));
});
test("a category price needs the gym in that package or a lower one", () => {
  const d = draft();
  d.packages[0] = withMonthlyPrice(withEntryPrice(d.packages[0], ""), "");
  d.timeRulesEnabled = false;
  assert.deepEqual(validatePolicy({ ...d, categoryPrices: { "6:40": "15", "6:10": "" } }, hours), []);
  assert.ok(validatePolicy({ ...d, categoryPrices: { "6:10": "15" } }, hours).some((i) => i.code === "mainPrice"));
});
