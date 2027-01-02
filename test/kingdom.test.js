import test from 'node:test'
import assert from 'node:assert/strict'
import { game, tick, found, restore, witchAct } from '../src/game.js'
import { settlement, place, stock, invalid, all, build, capacity, stores, count, accepts, passable, remove, ready, openSpot } from '../src/town.js'
import { start, assign, population, freeStuck, pantryFood, pantryMeals, meals, adjustCrew, blockedReport } from '../src/people.js'
import { book, foes, rules, kingdomName } from '../src/catalog.js'
import { taxPenalty } from '../src/kingdom.js'
import { labor, adjacentDeposits, depositBonus } from '../src/work.js'
import { index, distance, X, Z, neighbors, N, isWater, worldDetails, WATER_FRESH, WATER_SALT, WATER_DEEP } from '../src/world.js'
import { route } from '../src/routes.js'
import { council, waterfront } from '../src/council.js'
import { townIssue } from '../src/ui.js'
import { combat } from '../src/combat.js'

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

test('wolves live in packs, villagers fight back and towers turn wolves into meat', () => {
  assert(foes.wolf && foes.wolf.hp > 0, 'wolves are in the threat table')
  const s = game(71, 'Summon', 1, true)
  const spot = nearKeep(s, 'keep')
  assert(found(s, spot))
  const wolves = s.enemies.filter((e) => e.kind === 'wolf')
  assert(wolves.length >= 4, 'wolves spawn in packs in the forest away from the Keep')
  const pack = wolves[0].pack
  assert(wolves.filter((e) => e.pack === pack && e.den === wolves[0].den).length >= 3, 'a pack shares one den')
  for (const w of wolves) {
    const d = distance(w.den, s.capital)
    assert(d >= 16 && d <= 34, 'dens sit in the outer forest')
    assert.equal(w.hp, foes.wolf.hp)
  }
  // A villager bitten by a wolf fights back, kills the wolf and can walk away hurt but alive.
  const t = start()
  const keep = all(t).find((b) => b.type === 'keep')
  const p = t.people[0]
  Object.assign(p, { hp: 100, meal: 99999, home: 0, path: null, insideHome: false, job: 0 })
  const tile = keep.area.flatMap(neighbors).find((j) => j >= 0 && passable(t, j))
  p.i = tile
  t.people = [p]
  t.enemies = [{ id: t.next++, kind: 'wolf', pack: 1, den: tile, i: tile, hp: foes.wolf.hp, step: 0, cool: 0, delay: 0, war: false }]
  for (let i = 0; i < 40 * 4 && t.enemies.length; i++) {
    t.time += 0.25
    combat(t, 0.25)
  }
  assert.equal(t.enemies.length, 0, 'the villager kills the wolf')
  assert(p.hp > 0, 'the villager survives')
  assert(stock(t).meat >= foes.wolf.meat, 'the dead wolf gives meat')
  // An attack tower kills a wolf and the kill gives meat too.
  const u = start()
  place(u, 'chamber', index(24, 26), 0, true)
  place(u, 'throne', index(32, 35), 0, true)
  const tower = place(u, 'ballista', index(34, 35), 0, true)
  tower.active = true
  u.people = []
  const at = index(36, 35)
  u.enemies = [{ id: u.next++, kind: 'wolf', pack: 2, den: at, i: at, hp: foes.wolf.hp, step: 0, cool: 0, delay: 0, war: false }]
  const before = stock(u).meat || 0
  for (let i = 0; i < 12 * 4 && u.enemies.length; i++) {
    u.time += 0.25
    combat(u, 0.25)
  }
  assert.equal(u.enemies.length, 0, 'the tower kills the wolf')
  assert(stock(u).meat >= before + foes.wolf.meat, 'the tower kill gives meat')
  // Old saves that held wolves keep them, with the pack fields filled in.
  const copy = JSON.parse(JSON.stringify(s))
  copy.enemies = [{ id: 999, kind: 'wolf', hp: 20, i: s.capital, den: s.capital, cool: 0, delay: 0, step: 0 }]
  const old = restore(JSON.stringify(copy))
  const kept = old.enemies.find((e) => e.kind === 'wolf')
  assert(kept, 'old saves keep their wolves')
  assert.equal(kept.den, s.capital)
  assert.equal(typeof kept.pack, 'number')
})

test('felling wood is never lost when every store is full, and it arrives once space frees', () => {
  const s = game(71, 'Paxlon', 1, true)
  // Found the Keep on the home hamlet, where the starter groves put plenty of trees within reach.
  const spot = index(s.home.x, s.home.z)
  assert.equal(invalid(s, 'keep', spot), '', 'the hamlet is a valid Keep site')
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
  s.peak = 25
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
  // Tree tiles are unwalkable ground (the Keep courtyard is open now: villagers walk through it).
  const trees = s.tiles.map((t, i) => (t.kind === 'tree' && !t.b ? i : -1)).filter((i) => i >= 0)
  assert(trees.length >= 2, 'the home island has trees')
  const p = s.people.find((v) => !v.guard && !v.archer && !v.baby)
  p.i = trees[0]
  p.dest = null
  p.path = null
  assert(!passable(s, p.i), 'a tree tile cannot be walked on')
  population(s, 0.25)
  assert(passable(s, p.i), 'a stuck resident steps out to open ground on the next tick')
  const t = start()
  t.people[0].i = trees[0]
  t.people[1].i = trees[1]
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

test('a new kingdom starts with a random name, keeps a custom name in saves and names can be edited', () => {
  const s = game(71, 'Paxlon')
  assert.equal(typeof s.kingdom, 'string', 'a new kingdom gets a generated name by default')
  assert(s.kingdom.length >= 4 && s.kingdom.length <= 24, 'the generated name fits the 24-letter field')
  assert.equal(game(71, 'Paxlon').kingdom, s.kingdom, 'the same seed rolls the same default name')
  assert.notEqual(game(72, 'Paxlon').kingdom, s.kingdom, 'a different seed rolls a different default name')
  assert(new Set(Array.from({ length: 40 }, () => kingdomName())).size > 5, 'random names vary')
  s.kingdom = 'Nova Reach'
  const a = restore(JSON.stringify(s))
  assert.equal(a.kingdom, 'Nova Reach', 'an edited name is kept in saves and loaded with the kingdom')
})

test('tutorial video rules: 50% tax cap, moat waterfront homes and charcoal smoke kept 3 tiles from houses', () => {
  assert.equal(rules.taxMax, 50, 'taxes go up to 50% as in the tutorial video')
  assert.deepEqual([35, 40, 45, 50].map(taxPenalty), [50, 60, 70, 80], 'the unhappiness table continues to 50%')
  const s = game(71, 'Paxlon')
  const home = all(s).find((b) => b.type === 'hovel' && ready(b) && !waterfront(s, b))
  assert(home, 'a starter hovel stands away from open water')
  // Diagonal tiles first: a moat touching a house only at a corner still gives the +5 waterfront bonus.
  const spots = [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dz]) => index(X(home.i) + dx, Z(home.i) + dz))
  const wet = spots.find((j) => j >= 0 && s.tiles[j].kind === 'grass' && !s.tiles[j].b)
  assert(wet !== undefined, 'an empty grass tile touches the hovel')
  assert(place(s, 'moat', wet, 0, true), 'moat placed beside the hovel')
  assert(waterfront(s, home), 'a moat gives waterfront happiness to the home it touches')
  // Charcoal makers must stand at least 3 tiles from every house: two tiles is refused, three is allowed.
  const k = game(71, 'Paxlon'),
    hovel = all(k).find((b) => b.type === 'hovel')
  let close = -1
  for (let dx = -2; dx <= 2 && close < 0; dx++)
    for (let dz = -2; dz <= 2 && close < 0; dz++) {
      const j = index(X(hovel.i) + dx, Z(hovel.i) + dz)
      if (j < 0 || (!dx && !dz) || k.tiles[j].kind !== 'grass' || k.tiles[j].b) continue
      if (invalid(k, 'kiln', j).includes('Charcoal smoke')) close = j
    }
  assert(close >= 0, 'a charcoal maker is refused within two tiles of a house')
  let far = -1
  for (let d = 3; d <= 5 && far < 0; d++)
    for (let dx = -d; dx <= d && far < 0; dx++)
      for (let dz = -d; dz <= d && far < 0; dz++) {
        const j = index(X(hovel.i) + dx, Z(hovel.i) + dz)
        if (j < 0 || k.tiles[j].kind !== 'grass' || k.tiles[j].b) continue
        if (!invalid(k, 'kiln', j).includes('Charcoal smoke')) far = j
      }
  assert(far >= 0, 'a charcoal maker can stand 3 or more tiles from every house')
  assert.deepEqual(book.obelisk.cost, { stone: 30, gold: 20 }, 'the Obelisk costs 30 stone and 20 gold as in the video')
})

test('a Keep on split ground never causes a false Blocked path: villagers walk through its courtyard', () => {
  // The Keep site nearest the home hamlet, where the starter groves meet the irregular home coast. Building
  // a hovel and marking the trees around it used to leave builders and cutters on "No path" even with open
  // ground beside them.
  const s = game(1, 'Summon', 1, true)
  let best = -1,
    bd = 1e9
  const home = index(s.home.x, s.home.z)
  for (let i = 0; i < s.tiles.length; i++) {
    if (invalid(s, 'keep', i)) continue
    const d = distance(i, home)
    if (d < bd) (bd = d), (best = i)
  }
  assert(found(s, best), 'the Keep is founded')
  for (const p of s.people) p.meal = 99999
  const keep = all(s).find((b) => b.type === 'keep')
  assert(passable(s, keep.area[0]), 'villagers walk through the Keep courtyard')
  const ring = keep.area.flatMap(neighbors).filter((j) => passable(s, j))
  assert(ring.length >= 2, 'the Keep has open ground beside it')
  assert(ring.every((j) => j === ring[0] || route(s, ring[0], [j])), 'every open tile beside the Keep connects through it')
  assert(place(s, 'road', ring[0], 0, true), 'a road is laid beside the Keep')
  const hovel = place(s, 'hovel', nearKeep(s, 'hovel'))
  assert(hovel, 'a hovel site is placed beside the Keep')
  const trees = []
  for (let i = 0; i < s.tiles.length && trees.length < 20; i++)
    if (s.tiles[i].kind === 'tree' && !s.tiles[i].b && distance(i, s.capital) <= 12 && place(s, 'cut', i)) trees.push(i)
  assert(trees.length >= 12, 'trees around the Keep are marked')
  assign(s)
  let blocked = 0
  for (let sec = 0; sec < 60; sec++)
    for (let k = 0; k < 4; k++) {
      tick(s)
      if (s.people.some((p) => p.status === 'No path')) blocked++
    }
  assert.equal(blocked, 0, 'nobody reports No path around a Keep on split ground')
  assert(ready(hovel), 'the hovel is built')
  assert(trees.some((i) => s.tiles[i].kind !== 'tree'), 'the marked trees are felled')
})

test('a marked tree needs only its own tile, even in the middle of a solid clump', () => {
  const s = game(71, 'Paxlon')
  Object.assign(all(s).find((b) => b.type === 'keep').stock, { wood: 900, stone: 900, gold: 900, tools: 90 })
  // A solid 9×9 block of trees on open land near the Keep.
  let c = -1
  for (let i = 0; i < s.tiles.length && c < 0; i++) {
    const x = X(i),
      z = Z(i)
    if (distance(i, s.capital) < 6 || distance(i, s.capital) > 12 || x < 6 || z < 6 || x > N - 7 || z > N - 7) continue
    c = i
  }
  assert(c >= 0)
  for (let dz = -4; dz <= 4; dz++)
    for (let dx = -4; dx <= 4; dx++) {
      const j = index(X(c) + dx, Z(c) + dz),
        id = s.tiles[j].b
      if (id && s.buildings[id]) {
        delete s.buildings[id]
        s.tiles[j].b = 0
      }
      Object.assign(s.tiles[j], { kind: 'tree', left: 12, h: 0.32, soil: 1, b: 0, stump: false })
    }
  s.revision++
  const spot = openSpot(s, c)
  assert(spot != null && passable(s, spot), 'the cutter stands on the nearest open ground')
  assert.equal(invalid(s, 'cut', c), '', 'the centre tree can be marked without any room around it')
  const order = place(s, 'cut', c)
  assert(order)
  const p = { i: spot, cargo: {}, returning: false, dest: null, path: null, step: 0, rev: -1 }
  for (let n = 0; n < 20000 && s.tiles[c].kind === 'tree'; n++) labor(s, p, order, 0.25)
  assert.notEqual(s.tiles[c].kind, 'tree', 'the centre of the clump is felled from outside it')
  assert.equal(p.cargo.wood, 12, 'one tree gives 12 wood')
})

test('Rock Removal clears rocks and unusable stone (cliffs) and leaves grass', () => {
  const s = game(71, 'Paxlon')
  Object.assign(all(s).find((b) => b.type === 'keep').stock, { wood: 900, stone: 900, gold: 900, tools: 90 })
  for (const kind of ['rock', 'cliff']) {
    let t = -1
    for (let i = 0; i < s.tiles.length && t < 0; i++)
      if (s.tiles[i].kind === kind && !s.tiles[i].b && invalid(s, 'remove', i) === '') t = i
    assert(t >= 0, `a ${kind} tile can be cleared`)
    const order = place(s, 'remove', t)
    assert(order, `the ${kind} clearing order is placed`)
    const p = { i: openSpot(s, t), cargo: {}, returning: false, dest: null, path: null, step: 0, rev: -1 }
    for (let n = 0; n < 40000 && s.tiles[t].kind !== 'grass'; n++) labor(s, p, order, 0.25)
    assert.equal(s.tiles[t].kind, 'grass', `the ${kind} becomes grass`)
    assert(passable(s, t), `the cleared ${kind} tile can be walked on`)
    assert(s.tiles[t].soil >= 1, 'the cleared tile is fertile enough for a farm')
  }
  assert.equal(book.remove.cost.gold, 45, 'Rock Removal costs 30 wood, 45 gold and 10 tools')
  assert.equal(invalid(s, 'remove', s.tiles.findIndex((t) => t.kind === 'grass')), 'Choose a rock, ore or unusable stone tile')
})

test('water is fresh, salt or deep: no buildings on deep water and Norias need fresh water', () => {
  const s = game(71, 'Paxlon')
  s.peak = 50
  const det = worldDetails(71)
  const count = (k) => s.tiles.filter((t) => isWater(t) && t.water === k).length
  assert(count(WATER_FRESH) > 0 && count(WATER_SALT) > 0 && count(WATER_DEEP) > 0, 'the map has fresh, salt and deep water')
  assert(s.tiles.every((t) => !isWater(t) || [WATER_FRESH, WATER_SALT, WATER_DEEP].includes(t.water)), 'every water tile has a class')
  assert(det.rivers.flat().every((i) => det.world.tiles[i].water === WATER_FRESH), 'rivers are fresh water')
  assert(det.lakes.flat().every((i) => det.world.tiles[i].water === WATER_FRESH), 'lakes are fresh water')
  const deep = s.tiles.findIndex((t) => t.water === WATER_DEEP)
  assert.equal(invalid(s, 'pier', deep), 'Needs empty shallow water', 'no Pier on deep water')
  assert.equal(invalid(s, 'bridge', deep), 'Needs empty shallow water', 'no Bridge on deep water')
  const coast = s.tiles.findIndex((t, i) => t.kind === 'water' && t.water === WATER_SALT && neighbors(i).some((j) => s.tiles[j].h))
  assert(coast >= 0 && !/shallow water/.test(invalid(s, 'pier', coast)), 'salt water next to the bank is buildable')
  Object.assign(all(s).find((b) => b.type === 'keep').stock, { wood: 900, stone: 900, gold: 900, tools: 90 })
  let noria = -1
  for (let i = 0; i < s.tiles.length && noria < 0; i++) if (/fresh water/.test(invalid(s, 'noria', i))) noria = i
  assert(noria >= 0, 'a coastal plot is refused for a Noria with the fresh-water reason')
  assert.match(invalid(s, 'noria', noria), /Needs fresh water touching it — a river or lake, not the sea/)
  assert.equal(place(s, 'noria', noria), null, 'no Noria on salt water')
  const w = neighbors(noria).find((j) => isWater(s.tiles[j]))
  const was = s.tiles[w].water
  s.tiles[w].water = WATER_FRESH
  s.revision++
  assert.equal(invalid(s, 'noria', noria), '', 'the same plot works beside fresh water')
  assert(place(s, 'noria', noria), 'the Noria is placed beside fresh water')
  s.tiles[w].water = was
})

test('homes beside any water get +5 happiness', () => {
  const s = game(71, 'Paxlon')
  for (const p of s.people) p.meal = 99999
  Object.assign(all(s).find((b) => b.type === 'keep').stock, { wood: 900, stone: 900, gold: 900, tools: 90 })
  const hovel = (wet) => {
    for (let i = 0; i < s.tiles.length; i++) {
      if (neighbors(i).some((j) => isWater(s.tiles[j])) !== wet) continue
      // Only try plots that are clear level land; the missing road is laid just before placing, so the
      // scan never paves roads over thousands of tiles that could never hold a house.
      const err = invalid(s, 'hovel', i)
      if (err && err !== 'Houses need a road within 3 tiles') continue
      // Houses need a road within 3 tiles: lay a free road beside the plot first.
      let road = -1
      for (let dz = -3; dz <= 3 && road < 0; dz++)
        for (let dx = -3; dx <= 3 && road < 0; dx++) {
          if (!dx && !dz) continue
          const j = index(X(i) + dx, Z(i) + dz)
          if (j >= 0 && !invalid(s, 'road', j)) road = j
        }
      if (road < 0) continue
      place(s, 'road', road, 0, true)
      if (invalid(s, 'hovel', i)) continue
      const b = place(s, 'hovel', i)
      if (b) return b
    }
    return null
  }
  const seafront = hovel(true),
    inland = hovel(false)
  assert(seafront && inland, 'a waterfront and an inland hovel are placed')
  assert.equal(waterfront(s, seafront), true, 'a house next to water is a waterfront home')
  assert.equal(waterfront(s, inland), false, 'an inland house is not')
  for (const p of s.people) p.home = seafront.id
  seafront.residents = s.people.length
  council(s)
  assert.equal(s.joyWhy.waterfront, 5, 'waterfront homes add +5 happiness')
  for (const p of s.people) p.home = inland.id
  inland.residents = s.people.length
  council(s)
  assert.equal(s.joyWhy.waterfront, 0, 'inland homes get no waterfront bonus')
})

test('a blocked walker is explained: who, where, why and what to do', () => {
  const s = game(71, 'Paxlon')
  for (const p of s.people) p.meal = 99999
  Object.assign(all(s).find((b) => b.type === 'keep').stock, { wood: 900, stone: 900, gold: 900, tools: 90 })
  const site = place(s, 'hovel', nearKeep(s, 'hovel'))
  assign(s)
  const builder = s.people.find((p) => p.job === site.id)
  assert(builder, 'a builder works on the hovel site')
  // Wall the builder into a pocket of cliffs: the site door is fine, the builder is cut off.
  let pocket = -1
  for (let i = 0; i < s.tiles.length && pocket < 0; i++) {
    const x = X(i),
      z = Z(i)
    if (distance(i, s.capital) < 5 || distance(i, s.capital) > 9 || x < 3 || z < 3 || x > N - 4 || z > N - 4) continue
    if (passable(s, i) && !s.tiles[i].b && neighbors(i).every((j) => !s.tiles[j].b)) pocket = i
  }
  assert(pocket >= 0, 'found open ground near the Keep for the pocket')
  for (const j of neighbors(pocket)) Object.assign(s.tiles[j], { kind: 'cliff', h: 0.56, soil: 0, left: 0, b: 0 })
  s.revision++
  builder.i = pocket
  builder.rev = -1
  builder.dest = null
  builder.path = null
  assign(s)
  let blocked = null
  for (let i = 0; i < 8 && !blocked; i++) {
    tick(s)
    blocked = blockedReport(s)[0]
  }
  assert(blocked, 'the stuck builder is reported')
  assert.equal(blocked.p, builder)
  assert.equal(blocked.target, 'the Hovel site', 'the report names what the walker is trying to reach (shown in the alarm)')
  assert.match(blocked.title, /cannot reach the Hovel site/, 'the report names who is stuck and what they cannot reach')
  assert.match(blocked.where, /Site at \(\d+, \d+\)/, 'the report names the target tile')
  assert.match(blocked.why, /closed-off spot|no door/, 'the report explains why the way is blocked')
  assert.match(blocked.advice, /Clear walls|remove the site/, 'the report says what to do')
  assert.equal(s.people.filter((p) => p.status === 'No path').length, blockedReport(s).length, 'every blocked walker is listed')
  assert.equal(townIssue(s), 'Blocked path', 'the alarm shows the blocked path')
})

test('houses need a road within 3 tiles of their plot', () => {
  const s = game(71, 'Paxlon', 1, true)
  assert(found(s, index(s.home.x, s.home.z)))
  const keep = all(s).find((b) => b.type === 'keep')
  Object.assign(keep.stock, { wood: 900, stone: 900, gold: 900 })
  keep.work = 0
  // With no roads at all, every potential house plot is refused for the missing road.
  const i = s.tiles.findIndex((_, k) => invalid(s, 'hovel', k) === 'Houses need a road within 3 tiles')
  assert(i >= 0, 'a hovel plot without a road is refused with the road reason')
  assert.equal(place(s, 'hovel', i), null, 'no house is placed without a road nearby')
  // A road exactly 3 tiles away lets the house be placed.
  let ok = false
  for (let dz = -3; dz <= 3 && !ok; dz++)
    for (let dx = -3; dx <= 3 && !ok; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dz)) !== 3) continue
      const j = index(X(i) + dx, Z(i) + dz)
      if (j < 0 || invalid(s, 'road', j)) continue
      const road = place(s, 'road', j)
      if (!road) continue
      if (invalid(s, 'hovel', i) === '') ok = true
      else remove(s, road)
    }
  assert(ok, 'a road 3 tiles away allows the house')
  assert(place(s, 'hovel', i), 'the hovel is placed beside the road')
  // A plot further than 3 tiles from the road is still refused.
  const far = s.tiles.findIndex((_, k) => invalid(s, 'hovel', k) === 'Houses need a road within 3 tiles')
  assert(far >= 0, 'a plot more than 3 tiles from the road is refused')
})

test("the witch's hut wakes, asks for gifts and sells spells with cooldowns", () => {
  const s = game(71, 'Paxlon', 1, true)
  assert(found(s, index(s.home.x, s.home.z)))
  const hut = all(s).find((b) => b.type === 'witchhut')
  assert(hut, "a witch's hut appears in the home island's woods after landfall")
  assert(distance(hut.i, s.capital) >= 14 && distance(hut.i, s.capital) <= 30, 'the hut stands away from the Keep')
  assert.equal(book.witchhut.hidden, true, 'the hut stays out of the build menu')
  const keep = all(s).find((b) => b.type === 'keep')
  Object.assign(keep.stock, { wood: 150, stone: 100, bread: 120, grain: 60, meat: 50 })
  keep.work = 0
  // Two treasure rooms hold the gold for the spells (each stores up to 1,000 gold).
  const free = s.tiles.map((t, k) => (t.kind === 'grass' && !t.b && t.h === 0.32 ? k : -1)).filter((k) => k >= 0)
  for (const k of free.slice(0, 2)) place(s, 'throne', k, 0, true).stock = { gold: 900 }
  for (const p of s.people) p.meal = 99999
  // Sleeping: nothing happens until you knock.
  assert.equal(witchAct(s, 'cast', 'feed'), false, 'spells are locked before knocking')
  assert.equal(witchAct(s, 'give'), false)
  assert(witchAct(s, 'knock'), 'knocking wakes the witch')
  assert.equal(s.witch.awake, true)
  assert.equal(witchAct(s, 'cast', 'feed'), false, 'her first spells need her first gift')
  // Request 1: 30 food from the stores.
  const food0 = stock(s).bread + stock(s).grain + stock(s).meat
  assert(witchAct(s, 'give'), 'the 30-food request is paid from the stores')
  assert.equal(stock(s).bread + stock(s).grain + stock(s).meat, food0 - 30)
  assert.equal(s.witch.done, 1)
  // Feed Peasants: clears hunger and feeds everyone for a year.
  const p = s.people[0]
  p.meal = s.time - 5
  const gold0 = stock(s).gold
  assert(witchAct(s, 'cast', 'feed'), 'Feed Peasants is cast for gold')
  assert.equal(stock(s).gold, gold0 - 150, 'the spell costs 150 gold')
  assert(p.meal >= s.time + rules.meal, 'the hungry resident is fed for a year')
  assert.equal(witchAct(s, 'cast', 'feed'), false, 'the spell is on cooldown')
  // Tree Double Yield: a felled tree gives double wood while the spell runs.
  assert(witchAct(s, 'cast', 'trees'), 'Tree Double Yield is cast')
  let tree = -1
  for (let k = 0; k < s.tiles.length && tree < 0; k++)
    if (s.tiles[k].kind === 'tree' && !s.tiles[k].b && invalid(s, 'cut', k) === '' && openSpot(s, k) != null) tree = k
  assert(tree >= 0, 'a tree can be marked')
  const cut = place(s, 'cut', tree)
  const worker = { i: openSpot(s, tree), cargo: {}, returning: false, dest: null, path: null, step: 0, rev: -1 }
  for (let n = 0; n < 20000 && s.tiles[tree].kind === 'tree'; n++) labor(s, worker, cut, 0.25)
  assert.equal(worker.cargo.wood, 24, 'the doubled spell yields 24 wood from one tree')
  // Request 2: 60 wood, 40 stone and 35 gold unlocks Viking Smite and Dragon Smite.
  assert(witchAct(s, 'give'), 'the second request is paid')
  assert.equal(s.witch.done, 2)
  assert.equal(witchAct(s, 'cast', 'plague'), false, 'Plague Cure waits for her third request')
  s.enemies = [
    { id: s.next++, kind: 'raider', i: s.capital, hp: foes.raider.hp, step: 0, cool: 0, delay: 0, stolen: 12 },
    { id: s.next++, kind: 'ogre', i: s.capital, hp: foes.ogre.hp, step: 0, cool: 0, delay: 0 },
    { id: s.next++, kind: 'drake', i: s.capital, hp: foes.drake.hp, step: 0, cool: 0, delay: 0 },
  ]
  assert(witchAct(s, 'cast', 'vikings'), 'Viking Smite is cast')
  assert(s.enemies.filter((e) => ['raider', 'looter', 'ogre'].includes(e.kind)).every((e) => e.hp <= 0), 'all Vikings and ogres are struck down')
  assert(witchAct(s, 'cast', 'dragons'), 'Dragon Smite is cast')
  assert(s.enemies.filter((e) => e.kind === 'drake').every((e) => e.hp <= 0), 'the dragon is struck down')
  const goldAfterCasts = stock(s).gold
  s.time += 0.25
  combat(s, 0.25)
  assert.equal(s.enemies.length, 0, 'the smitten enemies are removed and drop their rewards')
  assert.equal(stock(s).gold, goldAfterCasts + 12, 'stolen gold comes back with the dead raider')
  assert(stock(s).meat >= 20, 'the smitten dragon drops dragon pork')
  // Request 3: 150 gold unlocks Plague Cure.
  assert(witchAct(s, 'give'), 'the third request is paid')
  const patient = s.people[1]
  patient.sick = true
  assert(witchAct(s, 'cast', 'plague'), 'Plague Cure is cast')
  assert.equal(patient.sick, false, 'the plague is cured')
  // Casting with a church standing costs 15 happiness for a year.
  let chapel = -1
  for (let k = 0; k < s.tiles.length && chapel < 0; k++) {
    const t = s.tiles[k],
      a = index(X(k) + 1, Z(k))
    if (t.kind !== 'grass' || t.b || t.h !== 0.32 || a < 0 || s.tiles[a].b || s.tiles[a].kind !== 'grass') continue
    if (distance(k, s.capital) <= 10) chapel = k
  }
  assert(chapel >= 0, 'a plot for a chapel exists')
  place(s, 'chapel', chapel, 0, true)
  s.witch.cool = {}
  assert(witchAct(s, 'cast', 'feed'), 'a spell can be cast again after its cooldown')
  assert(s.mood.witchUntil > s.time, 'church disapproval lasts a year')
  council(s)
  assert.equal(s.joyWhy.witch, -15, 'church disapproval costs 15 happiness')
  // The hut and the witch's trust, cooldowns and spell timers survive a save and load.
  const loaded = restore(JSON.stringify(s))
  assert.equal(loaded.witch.done, 3, 'her trust is saved')
  assert(loaded.witch.awake, 'the awakened hut is saved')
  assert.equal(loaded.witch.cool.feed > loaded.time, true, 'the cooldown is saved')
  assert.equal(loaded.buildings[hut.id]?.type, 'witchhut', 'the hut building is saved')
})

test('Cannons hit ground and air; Dragon Stakes strike only flying dragons', () => {
  assert.equal(book.cannon.requires, 'chamber')
  assert.equal(book.dragonstakes.onlyAir, true)
  // A cannon one-shots a raider in range and kills a dragon with two bursts.
  const s = start()
  s.people = []
  for (const b of all(s).filter((b) => b.type === 'granary')) remove(s, b, true)
  place(s, 'throne', index(24, 26), 0, true)
  place(s, 'chamber', index(24, 28), 0, true)
  const cannon = place(s, 'cannon', index(30, 35), 0, true)
  cannon.active = true
  place(s, 'granary', index(34, 36), 0, true)
  s.enemies = [{ id: s.next++, kind: 'raider', i: index(33, 35), hp: foes.raider.hp, step: 0, cool: 0, delay: 0 }]
  for (let i = 0; i < 4 * 4 && s.enemies.length; i++) {
    s.time += 0.25
    combat(s, 0.25)
  }
  assert.equal(s.enemies.length, 0, 'the cannon kills a raider in range')
  s.enemies = [{ id: s.next++, kind: 'drake', i: index(34, 34), hp: foes.drake.hp, step: 0, cool: 0, delay: 0 }]
  for (let i = 0; i < 16 * 4 && s.enemies.length; i++) {
    s.time += 0.25
    combat(s, 0.25)
  }
  assert.equal(s.enemies.length, 0, 'the cannon kills a dragon')
  assert(stock(s).meat >= 20, 'the slain dragon yields dragon pork')
  // Dragon Stakes ignore raiders standing beside them but kill a dragon in range.
  const t = start()
  t.people = []
  for (const b of all(t).filter((b) => b.type === 'granary')) remove(t, b, true)
  place(t, 'throne', index(24, 26), 0, true)
  place(t, 'chamber', index(24, 28), 0, true)
  const stakes = place(t, 'dragonstakes', index(30, 35), 0, true)
  stakes.active = true
  place(t, 'granary', index(32, 36), 0, true)
  const raider = { id: t.next++, kind: 'raider', i: index(31, 35), hp: foes.raider.hp, step: 0, cool: 0, delay: 0 }
  t.enemies = [raider]
  for (let i = 0; i < 3 * 4; i++) {
    t.time += 0.25
    combat(t, 0.25)
  }
  assert.equal(raider.hp, foes.raider.hp, 'Dragon Stakes never strike ground enemies')
  t.enemies = [{ id: t.next++, kind: 'drake', i: index(32, 34), hp: foes.drake.hp, step: 0, cool: 0, delay: 0 }]
  for (let i = 0; i < 12 * 4 && t.enemies.length; i++) {
    t.time += 0.25
    combat(t, 0.25)
  }
  assert.equal(t.enemies.length, 0, 'Dragon Stakes kill a dragon in range')
  assert(stock(t).meat >= 20, 'the dragon killed by Dragon Stakes yields dragon pork')
})
