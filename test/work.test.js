import test from 'node:test'
import assert from 'node:assert/strict'
import { index, distance, X, Z, N } from '../src/world.js'
const at = (s, dx, dz) => index(s.home.x + dx, s.home.z + dz)
import { settlement, all, stock, capacity, stores, count, passable, place, invalid, build } from '../src/town.js'
import { harvest, labor } from '../src/work.js'
import { assign, start, adjustCrew } from '../src/people.js'
import { game, tick } from '../src/game.js'

test('logger walks, extracts finite timber, holds cargo when full and delivers', () => {
  const s = settlement(),
    b = all(s).find((b) => b.type === 'logger'),
    p = { i: at(s, -1, 2), cargo: {}, returning: true }
  const before = stock(s).wood
  for (let i = 0; i < 600 && !p.cargo.wood; i++) {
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
  assert.equal(p.status, 'Storage full', 'a full store makes the worker wait with the load')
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
  const farm = place(s, 'farm', at(s, 3, 1), 0, true)
  const before = harvest(s, farm)
  assert(before >= 4)
  const orchard = all(s).find((b) => b.type === 'orchard')
  const apples = harvest(s, orchard)
  mill.staff = 1
  assert.equal(harvest(s, farm), before + 9)
  assert.equal(harvest(s, orchard), apples) // windmills do not affect orchards
})
test('construction loads arrive in batches then several builders raise the structure', () => {
  const s = start()
  s.peak = 25
  const site = place(s, 'cottage', at(s, 3, 4), 0, false)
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
  for (let i = 0; i < 1800 * 4; i++) tick(s)
  assert(stock(s).wood >= w0 + 60, 'the woodcutter keeps producing wood without felling orders')
  assert(trees() >= t0 - 3, 'the forester replaces the trees the woodcutter fells')
})
test('trees in a solid clump can be marked and felled from the nearest open tile', () => {
  const s = game(71, 'Paxlon')
  for (const p of s.people) p.meal = 99999
  // Find a 5x5 block of open ground on the home island so the 3x3 clump has open land around it.
  let home = -1
  for (let i = 0; i < s.tiles.length && home < 0; i++) {
    const x = i % N,
      z = Math.floor(i / N)
    if (Math.abs(x - s.home.x) > 18 || Math.abs(z - s.home.z) > 18) continue
    let ok = true
    for (let dz = -2; dz <= 2 && ok; dz++)
      for (let dx = -2; dx <= 2 && ok; dx++) {
        const t = s.tiles[i + dx + N * dz]
        if (!t || t.h < 0.3 || t.b || !['grass', 'tree'].includes(t.kind)) ok = false
      }
    if (ok) home = i
  }
  assert(home >= 0)
  for (let dz = -1; dz <= 1; dz++)
    for (let dx = -1; dx <= 1; dx++) Object.assign(s.tiles[home + dx + N * dz], { kind: 'tree', left: 12, b: 0 })
  // The centre tree has no open neighbour at all, yet it can be marked and felled.
  assert.equal(invalid(s, 'cut', home), '')
  let n = 0
  for (let dz = -1; dz <= 1; dz++)
    for (let dx = -1; dx <= 1; dx++) if (place(s, 'cut', home + dx + N * dz)) n++
  assert.equal(n, 9, 'every tree in the box is marked')
  assign(s)
  for (let i = 0; i < 240 * 4; i++) tick(s)
  const standing = [-1, 0, 1].flatMap((dz) => [-1, 0, 1].map((dx) => s.tiles[home + dx + N * dz].kind === 'tree')).filter(Boolean).length
  assert.equal(s.tiles[home].kind, 'grass', 'the boxed-in centre tree was felled')
  assert.equal(standing, 0, 'every tree in the clump was felled')
})

test('farms and orchards bring in one crop a year and rest in winter', () => {
  const s = game(71, 'Paxlon')
  for (const p of s.people) p.meal = 99999
  // Put workers on every food building so the farm and the orchard are staffed.
  s.quotas = { Food: 6 }
  assign(s)
  const farms = all(s).filter((b) => b.type === 'farm'),
    orchard = all(s).find((b) => b.type === 'orchard')
  assert(farms.every((b) => b.staff === 1))
  assert(orchard.staff >= 1, 'the orchard is staffed (3 job slots on the wiki)')
  for (const f of farms) assert(harvest(s, f) >= 12 && harvest(s, f) <= 33, 'each farm yields 12-33 grain a year')
  assert(harvest(s, orchard) >= 54 && harvest(s, orchard) <= 102, 'the orchard yields 54-102 fruit a year')
  // A staffed farm brings in a grain harvest within a year and delivers it to a store.
  let made = false
  for (let i = 0; i < 300 * 4 && !made; i++) {
    tick(s)
    made = (s.flow.made.grain || 0) > 0
  }
  assert(made, 'a staffed farm brings in a grain harvest within a year')
  // Winter: the field lies fallow and the crop makes no progress.
  const farm = farms[0],
    p = { i: farm.i, cargo: {} }
  s.time = 3 * 180 + 10
  s.season = 3
  farm.progress = 0.4
  labor(s, p, farm, 20)
  assert.equal(farm.progress, 0.4, 'winter leaves the field fallow')
})
test('swineherd feeds pigs from grain and the butcher turns pigs + tools into meat', () => {
  const s = game(71, 'Paxlon')
  const keep = all(s).find((b) => b.type === 'keep')
  Object.assign(keep.stock, { wood: keep.stock.wood + 200, stone: keep.stock.stone + 100, gold: keep.stock.gold + 150, grain: 60, tools: 10, bread: 120 })
  for (const p of s.people) p.meal = 99999
  // Pick the plots nearest the Keep so the two workers do not spend the whole year walking.
  const near = (type) => {
    let best = -1,
      bd = 1e9
    for (let i = 0; i < s.tiles.length; i++) {
      if (invalid(s, type, i)) continue
      const d = Math.hypot(X(i) - X(s.capital), Z(i) - Z(s.capital))
      if (d < bd) (bd = d), (best = i)
    }
    return best
  }
  s.peak = 50
  const stySpot = near('sty')
  assert(stySpot >= 0, 'Swineherd is buildable')
  const sty = place(s, 'sty', stySpot)
  assert(sty)
  // Pick the Butcher plot after the Swineherd stands, so its footprint never overlaps the new building.
  const butcherSpot = near('butcher')
  assert(butcherSpot >= 0, 'Butcher is buildable')
  const butcher = place(s, 'butcher', butcherSpot)
  assert(butcher)
  build(s, sty, 100)
  build(s, butcher, 100)
  // Every workplace can be staffed; put enough Food workers on the new Swineherd and Butcher.
  assert(adjustCrew(s, sty, 1))
  assert(adjustCrew(s, butcher, 1))
  assert(sty.staff >= 1 && butcher.staff >= 1, 'Swineherd and Butcher get workers')
  let meat = false, pigs = false
  for (let i = 0; i < 600 * 4 && !meat; i++) {
    tick(s)
    meat = stock(s).meat > 0
    pigs = pigs || (s.flow.made.pigs || 0) > 0 || (s.last?.made.pigs || 0) > 0 || stock(s).pigs > 0
  }
  assert(pigs, 'the Swineherd raises pigs from grain')
  assert(meat, 'the Butcher turns pigs and tools into meat')
})
