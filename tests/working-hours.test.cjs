const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

require.extensions[".ts"] = (module, filename) =>
  module._compile(
    ts.transpileModule(fs.readFileSync(filename, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
    }).outputText,
    filename,
  );

const { dayRangeError, TIME_OPTIONS } = require(path.join(__dirname, "..", "lib", "working-hours.ts"));
const r = (startTime, endTime) => ({ startTime, endTime });

test("valid days pass", () => {
  assert.equal(dayRangeError([]), null);
  assert.equal(dayRangeError([r("09:00", "13:00"), r("14:00", "22:00")]), null);
  assert.equal(dayRangeError([r("14:00", "22:00"), r("09:00", "14:00")]), null);
});

test("end before start and overlaps are reported", () => {
  assert.match(dayRangeError([r("10:00", "10:00")]), /sonra/);
  assert.match(dayRangeError([r("22:00", "09:00")]), /sonra/);
  assert.match(dayRangeError([r("09:00", "13:00"), r("12:00", "18:00")]), /kəsişir/);
});

test("time options cover the day in 15-minute steps", () => {
  assert.equal(TIME_OPTIONS[0], "00:00");
  assert.equal(TIME_OPTIONS[37], "09:15");
  assert.equal(TIME_OPTIONS.at(-1), "23:59");
});

test("typed times are understood in the usual short forms", () => {
  const { parseTyped } = require(path.join(__dirname, "..", "lib", "working-hours.ts"));
  const cases = { "9": "09:00", "09": "09:00", "930": "09:30", "0930": "09:30", "9:30": "09:30", "9.5": "09:05", "22 15": "22:15", "2215": "22:15", "23:59": "23:59", "0": "00:00" };
  for (const [typed, want] of Object.entries(cases)) assert.equal(parseTyped(typed), want, typed);
  for (const bad of ["", "24", "2460", "9:60", "abc", "12345", "9:3a"]) assert.equal(parseTyped(bad), null, bad);
});
