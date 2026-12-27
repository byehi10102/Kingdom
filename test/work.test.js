import test from 'node:test'
import assert from 'node:assert/strict'
import { index } from '../src/world.js'
import { settlement, all, stock, capacity, stores, count, passable, place } from '../src/town.js'
import { harvest, labor } from '../src/work.js'
import { assign, start } from '../src/people.js'
import { game } from '../src/game.js'

test('logger walks, extracts finite timber, holds cargo when full and delivers', () => {
  const s = settlement(),
    b = all(s).find((b) => b.type === 'logger'),
    p = { i: index(30, 33), cargo: {} }
  const before = stock(s).wood
  for (let i = 0; i < 100 && !p.cargo.wood; i++) {
    labor(s, p, b, 0.25)
    assert(passable(s, p.i))
  }
  assert.equal(p.cargo.wood, 4)
  assert.equal(stock(s).wood, before)
  assert.equal(s.tiles[b.source].left, 8)
  const keep = stores(s)[0],
    warehouse = stores(s).find((b) => b.type === 'warehouse')
  for (const b of [keep, warehouse]) b.stock.wood = (b.stock.wood || 0) + capacity(b) - count(b.stock)
  labor(s, p, b, 0.25)
  assert.match(p.status, /full/)
  assert.equal(p.cargo.wood, 4)
  keep.stock.wood = before
  warehouse.stock.wood = 0
  for (let i = 0; i < 50 && p.cargo.wood; i++) labor(s, p, b, 0.25)
  assert.equal(stock(s).wood, before + 4)
})
test('windmill boosts adjacent wheat harvests instead of milling flour', () => {
  const s = game(71, 'Paxlon')
  const mill = all(s).find((b) => b.type === 'mill')
  mill.staff = 0
  const farm = place(s, 'farm', index(34, 32), 0, true)
  const before = harvest(s, farm)
  assert(before >= 4)
  const orchard = all(s).find((b) => b.type === 'orchard')
  const apples = harvest(s, orchard)
  mill.staff = 1
  assert.equal(harvest(s, farm), before + 3)
  assert.equal(harvest(s, orchard), apples) // windmills do not affect orchards
})
test('construction loads arrive in batches then several builders raise the structure', () => {
  const s = start()
  const site = place(s, 'cottage', index(34, 35), 0, false)
  assert(site && site.loads.length)
  assert.equal(site.loads.reduce((n, l) => n + l.n, 0), 20 + 10)
  assign(s)
  const crew = s.people.filter((p) => p.job === site.id)
  assert.equal(crew.length, 2)
  // Funding lets both builders work; without enough workers only assigned crew counts.
  const p = crew[0]
  for (let i = 0; i < 1800 && site.work > 0; i++) labor(s, p, site, 0.25)
  assert(site.work < 10 && site.work >= 0)
})
