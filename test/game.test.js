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
test('trades, war parties and a well protecting the village', () => {
  const s = game(),
    w = stock(s).wood
  assert(diplomacy(s, 'trade'))
  assert.equal(stock(s).wood, w + 6)
  assert.equal(s.rival.wood, 2)
  assert(diplomacy(s, 'war'))
  assert(s.enemies.length > 0)
  const h = all(s).find((b) => b.type === 'hovel')
  h.fire = 1
  s.time = 1
  for (let i = 0; i < 4; i++) weather(s)
  assert(!h.fire)
  assert(h.hp < 60 && h.hp > 40)
})
