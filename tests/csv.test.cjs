const test = require('node:test')
const assert = require('node:assert')
const ts = require('typescript')
const fs = require('fs')
const src = ts.transpileModule(fs.readFileSync(__dirname + '/../lib/csv.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText
const m = { exports: {} }; new Function('module', 'exports', src)(m, m.exports)
const { csvCell } = m.exports

test('formulas are neutralised', () => {
  assert.strictEqual(csvCell('=HYPERLINK("x")'), `"'=HYPERLINK(""x"")"`)
  assert.strictEqual(csvCell('@SUM(A1)'), `"'@SUM(A1)"`)
  assert.strictEqual(csvCell('-2+3+cmd|x'), `"'-2+3+cmd|x"`)
})
test('numbers, phones and plain text stay', () => {
  assert.strictEqual(csvCell('+994 50 123 45 67'), '"+994 50 123 45 67"')
  assert.strictEqual(csvCell(-12.5), '"-12.5"')
  assert.strictEqual(csvCell('Sport Life'), '"Sport Life"')
  assert.strictEqual(csvCell(null), '""')
})
test('leading spaces, quotes and full-width signs are caught', () => {
  assert.strictEqual(csvCell(' =1+1'), `"' =1+1"`)
  assert.strictEqual(csvCell('"=cmd'), `"'""=cmd"`)
  assert.strictEqual(csvCell('＝1+1'), `"'＝1+1"`)
})
