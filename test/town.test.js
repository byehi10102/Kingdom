import test from 'node:test'
import assert from 'node:assert/strict'
import { settlement, place, stock, invalid, remove, build, improve, all, passable, ready, deposit } from '../src/town.js'
import { index, cells, neighbors, X, Z, distance } from '../src/world.js'
const at = (s, dx, dz) => index(s.home.x + dx, s.home.z + dz)
// Nearest valid farm plot far enough from the Keep that its whole 5x5 surroundings are open walkable ground.
const openFarm = (s) => {
  let best = -1,
    bd = 1e9
  for (let i = 0; i < s.tiles.length; i++) {
    if (invalid(s, 'farm', i)) continue
    const d = distance(i, s.capital)
    if (d <= 5 || d >= bd) continue
    let ok = true
    for (let dz = -2; dz <= 2 && ok; dz++)
      for (let dx = -2; dx <= 2 && ok; dx++) {
        const j = index(X(i) + dx, Z(i) + dz)
        if (j < 0 || !passable(s, j)) ok = false
      }
    if (ok) (bd = d), (best = i)
  }
  return best
}
test('construction pays once, cancellation returns materials, upgrade and demolition', () => {
  const s = settlement(),
    i = at(s, 2, 4),
    a = stock(s)
  s.peak = 25
  for (const b of all(s)) assert(b.area.every((j) => s.tiles[j].b === b.id && s.tiles[j].kind === 'grass'))
  const b = place(s, 'warehouse', i, 1)
  assert.equal(b.h, 2)
  assert.equal(stock(s).wood, a.wood - 10)
  assert(invalid(s, 'road', i))
  assert(invalid(s, 'manor', at(s, 4, 4)))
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
  // An open farm plot on the home island; ring it with moats so the farm has no open entrance at all.
  const p = openFarm(s)
  assert(p >= 0, 'needs an open farm plot')
  const area = cells(p, 3, 3),
    ring = [...new Set(area.flatMap(neighbors))].filter((j) => j >= 0 && !area.includes(j))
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
test('villagers can walk across farms and orchards, so they never block a path', () => {
  const s = settlement()
  for (const b of all(s).filter((b) => b.type === 'farm' || b.type === 'orchard'))
    assert(b.area.every((j) => passable(s, j)), `${b.type} tiles must be walkable`)
  // A new farm site is open field at once, even while it is still being built.
  const p = openFarm(s)
  assert(p >= 0)
  const farm = place(s, 'farm', p)
  assert(farm && !ready(farm))
  assert(passable(s, farm.i), 'a farm site must not block walking while it is built')
})
test('a deposit into a store that is already over-full never subtracts goods', () => {
  const s = settlement(),
    keep = all(s).find((b) => b.type === 'keep')
  Object.assign(keep.stock, { gold: 450, wood: 480 })
  const before = stock(s).gold,
    left = deposit(s, 'gold', 10)
  assert.equal(keep.stock.gold, 450, 'an over-full Keep neither takes nor adds gold')
  assert.equal(left, 0, 'the gold goes to a store with room')
  assert.equal(stock(s).gold, before + 10, 'the deposit never subtracts goods')
})
