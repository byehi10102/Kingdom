import test from 'node:test'
import assert from 'node:assert/strict'
import { index, distance } from '../src/world.js'
import { settlement, all, stock, capacity, stores, count, passable, place, invalid, build } from '../src/town.js'
import { harvest, labor } from '../src/work.js'
import { assign, start } from '../src/people.js'
import { game, tick } from '../src/game.js'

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
  assert.notEqual(p.status, 'Storage full or blocked', 'a full store never freezes the worker')
  assert.equal(p.cargo.wood, 4, 'the worker keeps the undelivered cargo')
  keep.stock.wood = before
  warehouse.stock.wood = 0
  for (let i = 0; i < 60 && p.cargo.wood; i++) labor(s, p, b, 0.25)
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
test('forester and woodcutter work together for steady wood without manual felling', () => {
  const s = game(71, 'Paxlon')
  for (const p of s.people) p.meal = 99999
  const keep = all(s).find((b) => b.type === 'keep')
  Object.assign(keep.stock, { bread: 60, grain: 20 })
  const logger = all(s).find((b) => b.type === 'logger')
  const wh = s.tiles.findIndex((_, i) => !invalid(s, 'warehouse', i))
  place(s, 'warehouse', wh)
  let best = -1, bd = 1e9
  for (let i = 0; i < s.tiles.length; i++) {
    if (invalid(s, 'nursery', i)) continue
    const d = distance(i, logger.i)
    if (d < bd) { bd = d; best = i }
  }
  assert(best >= 0)
  const nur = place(s, 'nursery', best)
  assert(nur)
  const trees = () => s.tiles.filter((t, i) => t.kind === 'tree' && t.left > 0 && distance(i, logger.i) <= 8).length
  const t0 = trees(), w0 = stock(s).wood
  for (let i = 0; i < 300 * 4; i++) tick(s)
  assert(stock(s).wood >= w0 + 30, 'the woodcutter keeps producing wood without felling orders')
  assert(trees() >= t0, 'the forester replaces the trees the woodcutter fells')
})
test('swineherd feeds pigs from grain and the butcher turns pigs + tools into meat', () => {
  const s = game(71, 'Paxlon')
  const keep = all(s).find((b) => b.type === 'keep')
  Object.assign(keep.stock, { wood: keep.stock.wood + 200, stone: keep.stock.stone + 100, gold: keep.stock.gold + 150, grain: 60, tools: 10, bread: 120 })
  for (const p of s.people) p.meal = 99999
  const stySpot = s.tiles.findIndex((_, i) => !invalid(s, 'sty', i)),
    butcherSpot = s.tiles.findIndex((_, i) => !invalid(s, 'butcher', i))
  assert(stySpot >= 0 && butcherSpot >= 0, 'Swineherd and Butcher are buildable')
  const sty = place(s, 'sty', stySpot),
    butcher = place(s, 'butcher', butcherSpot)
  assert(sty && butcher)
  build(s, sty, 100)
  build(s, butcher, 100)
  assign(s)
  let meat = false, pigs = false
  for (let i = 0; i < 300 * 4 && !meat; i++) {
    tick(s)
    meat = stock(s).meat > 0
    pigs = pigs || (s.flow.made.pigs || 0) > 0 || (s.last?.made.pigs || 0) > 0 || stock(s).pigs > 0
  }
  assert(pigs, 'the Swineherd raises pigs from grain')
  assert(meat, 'the Butcher turns pigs and tools into meat')
})
