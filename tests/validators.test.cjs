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

const { isPersonName, isAzMobile, isEmail } = require(path.join(__dirname, "..", "lib", "validators.ts"));

test("names accept letters of any alphabet, with spaces, hyphens and apostrophes between them", () => {
  for (const ok of ["Aysel", "Şəhriyar", "Gülnarə Ağa", "Anna-Maria", "O'Neil", "Ирина", " Aysel "]) assert.ok(isPersonName(ok), ok);
});

test("names reject digits, symbols, one letter and stray separators", () => {
  for (const bad of ["", "A", "Aysel1", "Ay$el", "Aysel!", "-Aysel", "Aysel-", "Ay  sel", "a".repeat(51), "😀"]) assert.ok(!isPersonName(bad), bad);
});

test("mobile numbers and e-mails", () => {
  assert.ok(isAzMobile("+994501234567"));
  assert.ok(!isAzMobile("+99412345678"));
  assert.ok(!isAzMobile("+994201234567"));
  assert.ok(isEmail("aysel@gmail.com"));
  assert.ok(!isEmail("aysel@gmail"));
  assert.ok(!isEmail("aysel gmail.com"));
});
