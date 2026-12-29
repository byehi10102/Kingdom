import test from 'node:test'
import assert from 'node:assert/strict'
import { game, tick, found } from '../src/game.js'
import { all, invalid, place } from '../src/town.js'
import { sectorInfo, workforce } from '../src/people.js'
import { X, Z } from '../src/world.js'

// Regression: felling a tree removes its work order at once. Cutters that still held that order were left in
// limbo until the next whole-second assign(), so Job Priority briefly showed Timber 4 / 5 while all five
// settlers were still felling. The working count must match the workforce on every tick once the Keep stands.
test('Timber working count never dips while all settlers fell trees', () => {
  const s = game(71, 'Paxlon', 1, true)
  let best = -1,
    bd = 1e9
  for (let i = 0; i < s.tiles.length; i++) {
    if (invalid(s, 'keep', i)) continue
    const d = Math.hypot(X(i) - 30, Z(i) - 30)
    if (d < bd) {
      bd = d
      best = i
    }
  }
  assert(best >= 0 && found(s, best), 'the Keep is founded near the home centre')
  for (let i = 0; i < s.tiles.length && all(s).filter((b) => b.type === 'cut').length < 8; i++)
    if (!invalid(s, 'cut', i)) place(s, 'cut', i)
  assert.equal(s.people.length, 5, 'five settlers start the kingdom')
  for (let i = 0; i < 400 * 4 && all(s).some((b) => b.type === 'keep' && b.work > 0); i++) tick(s)
  assert.equal(all(s).find((b) => b.type === 'keep').work, 0, 'the Keep finishes')
  let samples = 0
  for (let i = 0; i < 24 * 4; i++) {
    tick(s)
    for (const p of s.people) assert(!p.job || s.buildings[p.job], `t=${s.time}: no settler holds a removed job`)
    const rules = sectorInfo(s)
    const timber = rules.find((r) => r.key === 'Timber'),
      building = rules.find((r) => r.key === 'Construction')
    if ((!building || building.staff === 0) && timber?.cap > 0) {
      assert.equal(timber.staff, workforce(s), `t=${s.time}: Timber shows every worker (${workforce(s)})`)
      samples++
    }
  }
  assert(samples > 40, 'the Timber-only stretch was sampled on many ticks')
})
