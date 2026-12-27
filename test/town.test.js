import test from 'node:test'
import assert from 'node:assert/strict'
import { settlement, place, stock, invalid, remove, build, improve, all } from '../src/town.js'
import { index } from '../src/world.js'
test('construction pays once, cancellation returns materials, upgrade and demolition', () => {
  const s = settlement(),
    i = index(33, 35),
    a = stock(s)
  for (const b of all(s)) assert(b.area.every((j) => s.tiles[j].b === b.id && s.tiles[j].kind === 'grass'))
  const b = place(s, 'warehouse', i, 1)
  assert.equal(b.h, 2)
  assert.equal(stock(s).wood, a.wood - 10)
  assert(invalid(s, 'road', i))
  assert(invalid(s, 'manor', index(35, 35)))
  build(s, b, 2)
  assert.equal(b.work, 6)
  remove(s, b)
  assert.deepEqual(stock(s), a)
  const c = place(s, 'cottage', i)
  build(s, c, 10)
  assert(improve(s, c))
  assert(!improve(s, c))
  remove(s, c)
  assert.equal(s.tiles[i].b, 0)
})
