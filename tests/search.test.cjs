const test = require('node:test')
const assert = require('node:assert')
const ts = require('typescript')
const fs = require('fs')
const src = ts.transpileModule(fs.readFileSync(__dirname + '/../lib/search.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText
const m = { exports: {} }; new Function('module', 'exports', src)(m, m.exports)
const { foldSearch, matchesSearch } = m.exports

test('Azerbaijani i/İ/ı/I and case fold together', () => {
  for (const q of ['ismayil', 'ISMAYIL', 'İsmayıl', 'ismayıl', 'İSMAYİL']) assert.ok(matchesSearch(q, 'İsmayıl Əliyev'), q)
})
test('letters with marks match plain ones', () => {
  assert.ok(matchesSearch('sac feni', 'Saç feni'))
  assert.ok(matchesSearch('ŞAMPUN', 'şampun'))
  assert.ok(matchesSearch('Elivev'.replace('v', 'y'), 'Əliyev'))
  assert.ok(matchesSearch('ёлка', 'Елка'))
})
test('spaces, empty query and non-matches', () => {
  assert.ok(matchesSearch('  ', 'x'))
  assert.ok(matchesSearch('sanitar   qovşaq', 'Sanitar qovşaq'))
  assert.ok(!matchesSearch('hovuz', 'Hamam', null, undefined))
  assert.strictEqual(foldSearch(null), '')
})
