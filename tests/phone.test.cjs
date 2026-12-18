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

const { localDigits, storedDigits, formatLocal, toAzPhone, displayAzPhone } = require(path.join(__dirname, "..", "lib", "phone.ts"));

test("any way of writing an Azerbaijani number keeps the same 9 digits", () => {
  for (const typed of ["+994 50 123 45 67", "994501234567", "0501234567", "50 123 45 67", "(050) 123-45-67"]) {
    assert.equal(localDigits(typed), "501234567", typed);
  }
});

test("typing stops at 9 digits and empty stays empty", () => {
  assert.equal(localDigits("5012345678999"), "501234567");
  assert.equal(toAzPhone(""), "");
  assert.equal(toAzPhone("  "), "");
});

test("stored value is +994 plus the digits; shown value is grouped", () => {
  assert.equal(toAzPhone("50 123"), "+99450123");
  assert.equal(toAzPhone("+994501234567"), "+994501234567");
  assert.equal(formatLocal("501234567"), "50 123 45 67");
  assert.equal(formatLocal("501"), "50 1");
});

test("typing digit by digit round-trips through the stored value", () => {
  for (const number of ["994123456", "501234567", "991234567"]) {
    let stored = "";
    for (const ch of number) {
      const shown = formatLocal(storedDigits(stored));
      stored = toAzPhone(shown + ch);
    }
    assert.equal(stored, "+994" + number, number);
    assert.equal(storedDigits(stored), number);
  }
});

test("stored values from the server show without the country code", () => {
  assert.equal(storedDigits("+9941"), "1");
  assert.equal(storedDigits("+994 50 123 45 67"), "501234567");
  assert.equal(storedDigits("0501234567"), "501234567");
  assert.equal(storedDigits(null), "");
});

test("tables show stored numbers grouped, and leave odd ones as they are", () => {
  assert.equal(displayAzPhone("+994509991123"), "+994 50 999 11 23");
  assert.equal(displayAzPhone("0509991123"), "+994 50 999 11 23");
  assert.equal(displayAzPhone("+44 20 7946"), "+44 20 7946");
  assert.equal(displayAzPhone(""), "");
});
