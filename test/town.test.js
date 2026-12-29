import test from 'node:test'
import assert from 'node:assert/strict'
import { settlement, place, stock, invalid, remove, build, improve, all } from '../src/town.js'
import { index, cells, neighbors } from '../src/world.js'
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
test('farms and orchards need no entrance, and no entrance has to be kept for them', () => {
  const s = settlement(),
    keep = all(s).find((b) => b.type === 'keep')
  s.peak = 500
  Object.assign(keep.stock, { wood: 5000, stone: 5000, gold: 5000, tools: 500 })
  // A clear 3x3 plot (17..19, 24..26) and every tile around it. A 7x7 patch is levelled to grass first so the
  // test never depends on what terrain or woods the rolled world put on this corner of the home island.
  const p = index(17, 24),
    area = cells(p, 3, 3),
    ring = [...new Set(area.flatMap(neighbors))].filter((j) => j >= 0 && !area.includes(j)),
    patch = cells(index(15, 22), 7, 7)
  for (const j of patch) {
    const id = s.tiles[j].b
    if (id) {
      delete s.buildings[id]
      s.tiles[j].b = 0
    }
  }
  for (const j of patch) Object.assign(s.tiles[j], { kind: 'grass', h: 0.32, soil: 1, left: 0, b: 0 })
  // Ring the plot with moats: the farm has no open entrance at all, yet it can still be placed.
  for (const j of ring) assert(place(s, 'moat', j, 0, true))
  assert.equal(invalid(s, 'farm', p), '', 'a farm plot needs no open entrance')
  const farm = place(s, 'farm', p)
  assert(farm)
  // Walling in the last open side beside the farm is allowed: no entrance has to be kept for a farm.
  const lone = ring[0]
  remove(s, s.buildings[s.tiles[lone].b])
  Object.assign(s.tiles[lone], { kind: 'grass', h: 0.32, soil: 1, left: 0, b: 0 })
  assert.equal(invalid(s, 'wall', lone), '')
  assert(place(s, 'wall', lone))
})
