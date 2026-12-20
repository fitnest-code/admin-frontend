const test = require('node:test')
const assert = require('node:assert')
const ts = require('typescript')
const fs = require('fs')
const src = ts.transpileModule(fs.readFileSync(__dirname + '/../lib/table/column-resize.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText
const m = { exports: {} }; new Function('module', 'exports', 'require', src)(m, m.exports, require)
const { layoutColumnWidths } = m.exports

const sum = (widths) => Object.values(widths).reduce((a, b) => a + b, 0)
const columns = [
  { id: 'id', defaultWidth: 100, minWidth: 60 },
  { id: 'name', defaultWidth: 300, minWidth: 120 },
  { id: 'email', defaultWidth: 500, minWidth: 120 },
  { id: 'status', defaultWidth: 100, resizable: false },
]

test('saved widths wider than the row shrink to fit it exactly', () => {
  const widths = layoutColumnWidths(columns, {}, 700)
  assert.strictEqual(sum(widths), 700)
  assert.strictEqual(widths.status, 100)
  for (const c of columns) assert.ok(widths[c.id] >= (c.minWidth ?? 80), c.id)
})

test('the widest column gives up the most', () => {
  const widths = layoutColumnWidths(columns, {}, 700)
  assert.ok(1000 - 700 === (100 - widths.id) + (300 - widths.name) + (500 - widths.email))
  assert.ok(500 - widths.email > 300 - widths.name)
})

test('below the minimums it stops at them and the table scrolls', () => {
  const widths = layoutColumnWidths(columns, {}, 200)
  assert.deepStrictEqual(widths, { id: 60, name: 120, email: 120, status: 100 })
})

test('a wider row still fills', () => {
  assert.strictEqual(sum(layoutColumnWidths(columns, {}, 1300)), 1300)
})

test('a little spare room goes to the last resizable column only', () => {
  assert.deepStrictEqual(layoutColumnWidths(columns, {}, 1100), { id: 100, name: 300, email: 600, status: 100 })
})

test('a lot of spare room is shared evenly', () => {
  assert.deepStrictEqual(layoutColumnWidths(columns, {}, 1301), { id: 200, name: 400, email: 601, status: 100 })
})
