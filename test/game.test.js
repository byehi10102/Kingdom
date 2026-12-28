import test from 'node:test'
import assert from 'node:assert/strict'
import { game, tick, restore, diplomacy, weather } from '../src/game.js'
import { all, stock } from '../src/town.js'
test('a saved world advances identically after loading; rival expands', () => {
  const s = game()
  for (let i = 0; i < 433; i++) tick(s)
  assert(s.rival.sites.length > 4)
  const a = restore(JSON.stringify(s))
  for (let i = 0; i < 680; i++) {
    tick(s)
    tick(a)
  }
  assert.deepEqual(JSON.parse(JSON.stringify(s)), JSON.parse(JSON.stringify(a)))
  assert.throws(() => restore('{}'))
})
test('trades, war parties and villagers fetching well water to put out a fire', () => {
  const s = game(),
    w = stock(s).wood
  assert(diplomacy(s, 'trade'))
  assert.equal(stock(s).wood, w + 6)
  assert.equal(s.rival.wood, 2)
  assert(diplomacy(s, 'war'))
  assert(s.enemies.length > 0)
  // The war party is covered by combat tests; here let the villagers tackle a burning hovel beside the well.
  s.enemies = []
  s.rival.war = false
  const h = all(s).find((b) => b.type === 'hovel')
  h.fire = 1
  for (let i = 0; i < 70 * 4 && h.fire; i++) tick(s)
  assert.equal(h.fire, 0, 'villagers should put the fire out with well water')
  assert(h.hp < 60 && h.hp >= 40)
})
