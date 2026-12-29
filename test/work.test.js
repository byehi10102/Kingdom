import test from 'node:test'
import assert from 'node:assert/strict'
import { index, distance } from '../src/world.js'
import { settlement, all, stock, capacity, stores, count, passable, place, invalid, build } from '../src/town.js'
import { harvest, labor, yearEnd } from '../src/work.js'
import { assign, start, adjustCrew } from '../src/people.js'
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
test('trees in a solid clump can be marked and felled from the nearest open tile', () => {
  const s = game(71, 'Paxlon')
  for (const p of s.people) p.meal = 99999
  // Find a 5x5 block of open ground on the home island so the 3x3 clump has open land around it.
  let home = -1
  for (let i = 0; i < s.tiles.length && home < 0; i++) {
    const x = i % 192,
      z = Math.floor(i / 192)
    if (x < 24 || x > 60 || z < 24 || z > 60) continue
    let ok = true
    for (let dz = -2; dz <= 2 && ok; dz++)
      for (let dx = -2; dx <= 2 && ok; dx++) {
        const t = s.tiles[i + dx + 192 * dz]
        if (!t || t.h < 0.3 || t.b || !['grass', 'tree'].includes(t.kind)) ok = false
      }
    if (ok) home = i
  }
  assert(home >= 0)
  for (let dz = -1; dz <= 1; dz++)
    for (let dx = -1; dx <= 1; dx++) Object.assign(s.tiles[home + dx + 192 * dz], { kind: 'tree', left: 12, b: 0 })
  // The centre tree has no open neighbour at all, yet it can be marked and felled.
  assert.equal(invalid(s, 'cut', home), '')
  let n = 0
  for (let dz = -1; dz <= 1; dz++)
    for (let dx = -1; dx <= 1; dx++) if (place(s, 'cut', home + dx + 192 * dz)) n++
  assert.equal(n, 9, 'every tree in the box is marked')
  assign(s)
  for (let i = 0; i < 240 * 4; i++) tick(s)
  const standing = [-1, 0, 1].flatMap((dz) => [-1, 0, 1].map((dx) => s.tiles[home + dx + 192 * dz].kind === 'tree')).filter(Boolean).length
  assert.equal(s.tiles[home].kind, 'grass', 'the boxed-in centre tree was felled')
  assert.equal(standing, 0, 'every tree in the clump was felled')
})

test('farms and orchards pay a big bonus harvest at the end of each year', () => {
  const s = game(71, 'Paxlon')
  for (const p of s.people) p.meal = 99999
  // Put workers on every Food building so all farms, the mill and the orchard are staffed.
  s.quotas = { Food: 6 }
  assign(s)
  const farms = all(s).filter((b) => b.type === 'farm'),
    orchard = all(s).find((b) => b.type === 'orchard')
  assert(farms.every((b) => b.staff === 1))
  assert.equal(orchard.staff, 2)
  // Keep room for the bonus harvest: the Keep is nearly full, so add a Produce Storage for fruit.
  const spot = s.tiles.findIndex((t, i) => t.kind === 'grass' && !t.b && i > 4000)
  assert(spot >= 0)
  place(s, 'produce', spot, 0, true)
  const keep = all(s).find((b) => b.type === 'keep')
  keep.stock.wood = 0
  keep.stock.stone = 0
  keep.stock.gold = 0
  keep.stock.tools = 0
  const grain0 = stock(s).grain,
    fruit0 = stock(s).fruit,
    wantGrain = farms.reduce((n, b) => n + harvest(s, b) * 8, 0),
    wantFruit = harvest(s, orchard) * 6
  assert(wantGrain > 0 && wantFruit > 0)
  // One tick before the end of the fourth season (Winter) ends the year and pays the bonus.
  s.time = 4 * 180 - 0.25
  tick(s)
  assert.equal(s.last.made.grain, wantGrain, 'staffed farms pay 8 normal harvests at year end')
  assert.equal(stock(s).grain, grain0 + wantGrain, 'the grain bonus reaches the stores')
  assert.equal(stock(s).fruit, fruit0 + wantFruit, 'the orchard pays 6 normal harvests at year end')
  assert(s.log.some((l) => /Year’s end harvest/.test(l.text)))
  // No bonus at other season changes; calling yearEnd directly returns the totals, paused farms pay nothing.
  s.time = 180 - 0.25
  tick(s)
  assert.equal(s.last.made.grain || 0, 0, 'summer start alone pays no bonus')
  const bonus = yearEnd(s)
  assert.deepEqual(bonus, { grain: wantGrain, fruit: wantFruit })
  for (const b of all(s)) if (b.type === 'farm' || b.type === 'orchard') b.paused = true
  assert.deepEqual(yearEnd(s), {})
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
  // Every workplace can be staffed; put enough Food workers on the new Swineherd and Butcher.
  assert(adjustCrew(s, sty, 1))
  assert(adjustCrew(s, butcher, 1))
  assert(sty.staff >= 1 && butcher.staff >= 1, 'Swineherd and Butcher get workers')
  let meat = false, pigs = false
  for (let i = 0; i < 300 * 4 && !meat; i++) {
    tick(s)
    meat = stock(s).meat > 0
    pigs = pigs || (s.flow.made.pigs || 0) > 0 || (s.last?.made.pigs || 0) > 0 || stock(s).pigs > 0
  }
  assert(pigs, 'the Swineherd raises pigs from grain')
  assert(meat, 'the Butcher turns pigs and tools into meat')
})
