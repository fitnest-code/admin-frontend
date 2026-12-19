const test = require('node:test')
const assert = require('node:assert')
const ts = require('typescript')
const fs = require('fs')
const src = ts.transpileModule(fs.readFileSync(__dirname + '/../lib/date-range.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText
const m = { exports: {} }; new Function('module', 'exports', 'require', src)(m, m.exports, require)
const { presetRange } = m.exports
const now = new Date(2026, 2, 15)

test('presets', () => {
  assert.deepStrictEqual(presetRange('today', now), { from: '2026-03-15', to: '2026-03-15' })
  assert.deepStrictEqual(presetRange('last7', now), { from: '2026-03-09', to: '2026-03-15' })
  assert.deepStrictEqual(presetRange('thisMonth', now), { from: '2026-03-01', to: '2026-03-31' })
  assert.deepStrictEqual(presetRange('lastMonth', now), { from: '2026-02-01', to: '2026-02-28' })
  assert.deepStrictEqual(presetRange('lastMonth', new Date(2026, 0, 10)), { from: '2025-12-01', to: '2025-12-31' })
})
