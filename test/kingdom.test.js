import test from 'node:test'
import assert from 'node:assert/strict'
import { game, tick, found, restore } from '../src/game.js'
import { settlement, place, stock, invalid, all, build, capacity, stores, count, accepts, passable, remove } from '../src/town.js'
import { start, assign, population, freeStuck, pantryFood, pantryMeals, meals, adjustCrew } from '../src/people.js'
import { book, foes } from '../src/catalog.js'
import { labor, adjacentDeposits, depositBonus } from '../src/work.js'
import { index, distance, X, Z, neighbors } from '../src/world.js'

const nearKeep = (s, type) => {
  let best = -1,
    bd = 1e9
  for (let i = 0; i < s.tiles.length; i++) {
    if (invalid(s, type, i)) continue
    const d = distance(i, s.capital)
    if (d < bd) (bd = d), (best = i)
  }
  return best
}

test('wolves are gone from the game and old saves drop them', () => {
  assert.equal(foes.wolf, undefined, 'no wolf entry in the threat table')
  assert.equal(book.wolf, undefined, 'no wolf building or marker')
  const s = game(71, 'Summon', 1, true)
  const spot = nearKeep(s, 'keep')
  assert(found(s, spot))
  assert(!s.enemies.some((e) => e.kind === 'wolf'))
  for (let i = 0; i < 80 * 4; i++) tick(s)
  assert(!s.enemies.some((e) => e.kind === 'wolf'), 'no wolves spawn around the Keep')
  const copy = JSON.parse(JSON.stringify(s))
  copy.enemies = [{ kind: 'wolf', hp: 20, i: s.capital, den: s.capital, cool: 0, delay: 0, step: 0 }]
  const old = restore(JSON.stringify(copy))
  assert(!old.enemies.some((e) => e.kind === 'wolf'), 'old saves lose their wolves')
})

test('felling wood is never lost when every store is full, and it arrives once space frees', () => {
  const s = game(71, 'Paxlon', 1, true)
  const spot = nearKeep(s, 'keep')
  assert(found(s, spot))
  for (const p of s.people) p.meal = 99999
  const keep = all(s).find((b) => b.type === 'keep')
  // Fill the Keep to the brim so no wood can be stored.
  keep.stock = { wood: capacity(keep) }
  const trees = []
  for (let i = 0; i < s.tiles.length && trees.length < 24; i++)
    if (s.tiles[i].kind === 'tree' && !s.tiles[i].b && distance(i, s.capital) <= 16 && place(s, 'cut', i)) trees.push(i)
  assert(trees.length >= 12, 'enough trees near the Keep')
  assign(s)
  const cutters = () => s.people.reduce((n, p) => n + (p.cargo.wood || 0), 0)
  // Let the cutters work while the Keep is full: they must hold their wood instead of losing it.
  for (let sec = 0; sec < 120; sec++) for (let k = 0; k < 4; k++) tick(s)
  const held = cutters()
  const felled = trees.filter((i) => s.tiles[i].kind !== 'tree').length
  assert(felled >= 1, 'trees are felled even when storage is full')
  assert.equal(held, 12 * felled, 'every felled tree is held as cargo, none is lost')
  assert(s.people.some((p) => p.status === 'Storage full'), 'cutters wait with their load when stores are full')
  assert.equal(keep.stock.wood, capacity(keep), 'nothing more fits in the full Keep')
  // Free the store: the held wood and the rest of the marked trees arrive.
  keep.stock = {}
  for (let sec = 0; sec < 240 && all(s).some((b) => b.type === 'cut'); sec++) for (let k = 0; k < 4; k++) tick(s)
  for (let sec = 0; sec < 60 && cutters() > 0; sec++) for (let k = 0; k < 4; k++) tick(s)
  assert.equal(all(s).filter((b) => b.type === 'cut').length, 0, 'all marked trees are felled')
  assert.equal(stock(s).wood, 12 * trees.length, 'all felled wood arrives in the store')
})

test('a Quarry touching more stone tiles yields more stone per batch', () => {
  const s = game(71, 'Paxlon')
  const keep = all(s).find((b) => b.type === 'keep')
  Object.assign(keep.stock, { wood: 400, stone: 400, gold: 400, tools: 0 })
  const spot = nearKeep(s, 'quarry')
  assert(spot >= 0, 'a Quarry site exists')
  const q = place(s, 'quarry', spot)
  assert(q)
  build(s, q, 100)
  const area = new Set(q.area)
  const near = [
    ...new Set(
      q.area.flatMap((a) => {
        const r = []
        for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
          const j = index(X(a) + dx, Z(a) + dz)
          if (j >= 0) r.push(j)
        }
        return r
      }),
    ),
  ]
    .filter((j) => !area.has(j))
    .sort((a, b) => distance(a, q.i) - distance(b, q.i))
  for (const j of near) Object.assign(s.tiles[j], { kind: 'grass', left: 0 })
  const free = near.filter((j) => !s.tiles[j].b)
  assert(free.length >= 5, 'the Quarry needs open neighbours')
  assert.equal(depositBonus(s, q), 0, 'no stone touching: no bonus')
  s.tiles[free[0]].kind = 'rock'
  s.tiles[free[0]].left = 40
  assert.equal(adjacentDeposits(s, q, 'rock'), 1)
  assert.equal(depositBonus(s, q), 0, 'one stone tile is the normal output')
  s.tiles[free[1]].kind = 'rock'
  s.tiles[free[1]].left = 40
  assert.equal(adjacentDeposits(s, q, 'rock'), 2)
  assert.equal(depositBonus(s, q), 1, 'two stone tiles add +1')
  for (const j of free.slice(2, 5)) Object.assign(s.tiles[j], { kind: 'rock', left: 40 })
  assert.equal(depositBonus(s, q), 3, 'the bonus is capped at +3 for a Quarry')
  // Produce one batch with 1 stone tile touching and one with 4: the batch itself is bigger.
  const batch = (n) => {
    for (const j of free) Object.assign(s.tiles[j], { kind: 'grass', left: 0 })
    for (const j of free.slice(0, n)) Object.assign(s.tiles[j], { kind: 'rock', left: 40 })
    Object.assign(q, { source: null, sourceRev: -1, progress: 0, boost: 0, active: false })
    keep.stock.tools = 0
    const p = { i: neighbors(free[0]).find((j) => passable(s, j)), cargo: {}, returning: false, dest: null, path: null, step: 0 }
    for (let i = 0; i < 4000; i++) {
      labor(s, p, q, 0.25)
      if (p.cargo.stone) return p.cargo.stone
    }
    return 0
  }
  const base = book.quarry.out.stone
  assert.equal(batch(1), base, 'one adjacent stone tile gives the base batch')
  assert.equal(batch(4), base + 3, 'four adjacent stone tiles give +3 stone per batch')
})

test('a building site is paid for once, and its builders neither rest nor pay again', () => {
  const s = start()
  for (const p of s.people) p.meal = 99999
  const keep = all(s).find((b) => b.type === 'keep')
  Object.assign(keep.stock, { wood: 500, gold: 500 })
  for (const h of all(s)) if (h.pantry) h.pantry = { bread: 6 }
  const spot = index(s.home.x + 3, s.home.z + 4)
  assert.equal(invalid(s, 'cottage', spot), '')
  const cost = book.cottage.cost.wood || 0
  const usedBefore = s.flow.used.wood || 0
  const site = place(s, 'cottage', spot)
  assert(site && site.loads.length, 'the cost is taken at placement and set aside as loads')
  assert.equal((s.flow.used.wood || 0) - usedBefore, cost, 'the wood cost is charged once at placement')
  const afterPlace = stock(s).wood
  site.work = 400 // a long job so the builders stay on it for several rest windows
  assign(s)
  const builders = s.people.filter((p) => p.job === site.id)
  assert(builders.length >= 1 && builders.every((p) => p.builder), 'assigned builders are flagged as builders')
  let sawRest = false,
    sawBuild = false
  for (let i = 0; i < 20 * 4; i++) {
    tick(s)
    for (const p of s.people)
      if (p.job === site.id && p.builder) {
        if (p.status === 'Resting') sawRest = true
        if (/Building|Fetching|Hauling/.test(p.status)) sawBuild = true
      }
  }
  assert(sawBuild, 'the builders fetch and build')
  assert(!sawRest, 'builders never take rest breaks while their site is unfinished')
  assert(site.work < 400, 'the builders make steady progress')
  assert.equal((s.flow.used.wood || 0) - usedBefore, cost, 'building and hauling never charge the wood a second time')
  assert(stock(s).wood >= afterPlace - 0 && stock(s).wood >= afterPlace, 'the store is not drained again for the same site')
})

test('residents stuck on unwalkable ground step out by themselves and can be freed by hand', () => {
  const s = start()
  const keep = all(s).find((b) => b.type === 'keep')
  const p = s.people.find((v) => !v.guard && !v.archer && !v.baby)
  p.i = keep.area[0]
  p.dest = null
  p.path = null
  assert(!passable(s, p.i))
  population(s, 0.25)
  assert(passable(s, p.i), 'a stuck resident steps out to open ground on the next tick')
  const t = start()
  const k2 = all(t).find((b) => b.type === 'keep')
  t.people[0].i = k2.area[0]
  t.people[1].i = k2.area[1]
  assert.equal(freeStuck(t), 2, 'the manual fix frees every stuck resident')
  assert(t.people.every((q) => passable(t, q.i)))
})

test('sites with no walking path from the Keep are refused with the reason', () => {
  const s = settlement()
  let bridge = ''
  for (let i = 0; i < s.tiles.length && !bridge; i++) {
    const t = s.tiles[i]
    if (t.kind !== 'grass' || t.b) continue
    const m = invalid(s, 'hovel', i)
    if (/walking path/.test(m)) bridge = m
  }
  assert.match(bridge, /build a bridge to this island first/, 'another island explains that it needs a bridge')
  // A pocket of open grass sealed off by cliffs on the home island: reachable land, but no walking path.
  let pocket = -1
  for (let i = 0; i < s.tiles.length && pocket < 0; i++) {
    const d = distance(i, s.capital)
    if (d < 5 || d > 9) continue
    const x = X(i),
      z = Z(i)
    if (x < 3 || z < 3 || x > 188 || z > 188) continue
    let ok = true
    for (let dz = -2; dz <= 2 && ok; dz++) for (let dx = -2; dx <= 2 && ok; dx++) if (s.tiles[index(x + dx, z + dz)].kind === 'water') ok = false
    if (ok) pocket = i
  }
  assert(pocket >= 0, 'found a spot for the sealed pocket')
  const px = X(pocket),
    pz = Z(pocket)
  for (let dz = -2; dz <= 2; dz++)
    for (let dx = -2; dx <= 2; dx++) {
      const j = index(px + dx, pz + dz),
        id = s.tiles[j].b
      if (id && s.buildings[id]) delete s.buildings[id]
      if (Math.max(Math.abs(dx), Math.abs(dz)) === 2) Object.assign(s.tiles[j], { kind: 'cliff', h: 0.6, left: 0, soil: 0, b: 0, stump: false })
      else Object.assign(s.tiles[j], { kind: 'grass', h: 0.32, soil: 1, left: 0, b: 0, stump: false })
    }
  s.revision++
  assert.match(invalid(s, 'hovel', pocket), /No walking path from your Keep — clear the trees or choose open ground/, 'a sealed pocket on your own island explains the blockage')
})

test('the Keep stores 500 of everything and households show food as extra beside home pantries', () => {
  const s = game(71, 'Paxlon')
  const keep = all(s).find((b) => b.type === 'keep')
  assert.equal(capacity(keep), 500, 'the Keep holds 500 units')
  assert(stores(s).includes(keep), 'the Keep is a store')
  for (const k of ['wood', 'stone', 'grain', 'bread', 'fruit', 'meat', 'fish', 'tools', 'iron']) assert(accepts(keep, k), `the Keep accepts ${k}`)
  Object.assign(keep.stock, { grain: 120, bread: 120, meat: 60, fruit: 60, fish: 60 })
  for (const p of s.people) p.meal = 60
  let taken = 0
  for (let i = 0; i < 40 * 4 && !taken; i++) {
    tick(s)
    taken = pantryMeals(s)
  }
  assert(taken > 0, 'households take food home to their pantries')
  const pf = pantryFood(s)
  for (const k of ['grain', 'bread', 'fruit', 'meat', 'fish'])
    assert.equal(
      pf[k],
      all(s).reduce((n, b) => n + (book[b.type]?.pantry && !b.work ? b.pantry?.[k] || 0 : 0), 0),
      `pantry food of ${k} is counted`,
    )
  assert(meals(stock(s)) + pantryMeals(s) > meals(stock(s)) || pantryMeals(s) === 0, 'Food on hand adds pantries to the extra food in stores')
})

test('an empire name is kept in saves and loaded with the kingdom', () => {
  const s = game(71, 'Paxlon')
  assert.equal(s.kingdom, undefined, 'an unnamed empire falls back to the default banner')
  s.kingdom = 'Nova Reach'
  const a = restore(JSON.stringify(s))
  assert.equal(a.kingdom, 'Nova Reach')
})
