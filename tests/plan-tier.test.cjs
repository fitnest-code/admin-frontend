const test = require('node:test')
const assert = require('node:assert')
const ts = require('typescript')
const fs = require('fs')
const src = ts.transpileModule(fs.readFileSync(__dirname + '/../modules/subscriptions/plan-tier.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText
const m = { exports: {} }; new Function('module', 'exports', 'require', src)(m, m.exports, require)
const { planTier, planRank } = m.exports

test('three languages, any case', () => {
  const cases = {
    bronze: ['Bronze', 'BRONZE', 'Bürünc', 'BÜRÜNC', 'Бронза', 'БРОНЗА', 'бронза'],
    silver: ['Silver', 'SILVER', 'Gümüş', 'GÜMÜŞ', 'gumus', 'Серебро', 'СЕРЕБРО'],
    gold: ['Gold', 'GOLD', 'Qızıl', 'QIZIL', 'QİZİL', 'Золото', 'ЗОЛОТО'],
    platinum: ['Platinum', 'PLATINUM', 'Platin', 'PLATİN', 'Платина', 'ПЛАТИНА'],
  }
  for (const [tier, names] of Object.entries(cases)) for (const n of names) assert.strictEqual(planTier(n), tier, n)
})

test('unknown and ranks', () => {
  assert.strictEqual(planTier('Premium'), null)
  assert.strictEqual(planTier(''), null)
  assert.strictEqual(planTier(undefined), null)
  assert.deepStrictEqual(['Bronze', 'Silver', 'Gold', 'Platinum', 'x'].map(planRank), [1, 2, 3, 4, 0])
})
