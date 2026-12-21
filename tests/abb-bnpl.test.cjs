const test = require('node:test')
const assert = require('node:assert')
const ts = require('typescript')
const fs = require('fs')
const src = ts.transpileModule(fs.readFileSync(__dirname + '/../modules/abb-bnpl/utils.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText
const m = { exports: {} }; new Function('module', 'exports', src)(m, m.exports)
const { abbTone, refreshCooldownSeconds, errorMessage, abbDateRange } = m.exports

test('status tones, unknown falls back to neutral', () => {
  assert.strictEqual(abbTone('COMPLETED'), 'success')
  assert.strictEqual(abbTone('FAILED'), 'danger')
  assert.strictEqual(abbTone('WHATEVER'), 'neutral')
  assert.strictEqual(abbTone(null), 'neutral')
})
test('refresh cooldown only from a 429 body', () => {
  assert.strictEqual(refreshCooldownSeconds({ status: 429, payload: { code: 'BNPL_REFRESH_COOLDOWN', retryAfterSeconds: 12.2 } }), 13)
  assert.strictEqual(refreshCooldownSeconds({ status: 429, payload: {} }), 1)
  assert.strictEqual(refreshCooldownSeconds({ status: 502, payload: { retryAfterSeconds: 5 } }), null)
  assert.strictEqual(refreshCooldownSeconds(new Error('x')), null)
})
test('error message from either body shape', () => {
  assert.strictEqual(errorMessage({ payload: { message: 'down' } }), 'down')
  assert.strictEqual(errorMessage({ payload: { error: { message: 'deep' } } }), 'deep')
  assert.strictEqual(errorMessage({}), null)
})
test('date ranges', () => {
  const now = new Date(2026, 11, 21)
  assert.deepStrictEqual(abbDateRange('today', '', '', now), { dateFrom: '2026-12-21', dateTo: '2026-12-21' })
  assert.deepStrictEqual(abbDateRange('7', '', '', now), { dateFrom: '2026-12-15', dateTo: '2026-12-21' })
  assert.deepStrictEqual(abbDateRange('30', '', '', now), { dateFrom: '2026-11-22', dateTo: '2026-12-21' })
  assert.deepStrictEqual(abbDateRange('custom', '2026-01-01', '', now), { dateFrom: '2026-01-01', dateTo: undefined })
  assert.deepStrictEqual(abbDateRange(null, '', '', now), {})
})
