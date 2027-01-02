import test from 'node:test'
import assert from 'node:assert/strict'
import { game, found, tick, restore, merchant, weather } from '../src/game.js'
import { all, place, invalid, remove, stock, accepts, improve, reach, soil, build } from '../src/town.js'
import { council, celebrate } from '../src/council.js'
import { assign, priorities, recruit, resident } from '../src/people.js'
import { harvest, labor } from '../src/work.js'
import { combat } from '../src/combat.js'
import { index } from '../src/world.js'
import { rules, book, fleetPeriod } from '../src/catalog.js'

const run = (s, n) => {
  for (let i = 0; i < n / rules.tick; i++) tick(s)
}
const get = (s, type) => all(s).find((b) => b.type === type)
const at = (s, dx, dz) => index(s.home.x + dx, s.home.z + dz)
const instant = (s, type, dx, dz) => place(s, type, at(s, dx, dz), 0, true)

test('founding freezes the clock, checks roads and delivers materials before labor', () => {
  const s = game(71, 'Paxlon', 1, true)
  run(s, 12)
  assert.equal(s.time, 0)
  assert.equal(s.people.length, 0)
  assert(!found(s, 0))
  assert(found(s, at(s, -1, -1)))
  assert.equal(s.people.length, 5)
  assert(!found(s, at(s, 3, 2)))
  // Houses need a road within 3 tiles: the plot is refused before the road, then allowed.
  assert.equal(invalid(s, 'hovel', at(s, -1, 3)), 'Houses need a road within 3 tiles')
  assert(place(s, 'road', at(s, 0, 2)))
  assert.equal(invalid(s, 'hovel', at(s, -1, 3)), '')
  const home = place(s, 'hovel', at(s, -1, 3)),
    tree = place(s, 'cut', at(s, -5, -3))
  assert(home && tree)
  assert.equal(stock(s).wood, rules.founding.wood - 1 - 5)
  assign(s)
  run(s, 1)
  assert.equal(home.work, 5)
  assert(home.loads.length)
  const loaded = restore(JSON.stringify(s))
  run(s, 40)
  run(loaded, 40)
  assert.deepEqual(JSON.parse(JSON.stringify(s)), JSON.parse(JSON.stringify(loaded)))
  assert.equal(home.work, 0)
  assert.equal(home.loads.length, 0)
  assert.equal(stock(s).wood, rules.founding.wood - 1 - 5 + 12)
  assert.equal(s.tiles[tree.i].kind, 'grass')
  assert(!s.buildings[tree.id])
})
test('priority reassigns work and preserves cargo; an archer cannot be hired twice', () => {
  const s = game()
  const quarry = get(s, 'quarry')
  s.people = s.people.slice(0, 5)
  assign(s)
  assert(quarry.staff < 4, 'auto-staffing shares the five workers across the trades')
  // Asking the Industry field for 4 workers (the Job Priority + button) pulls them from other fields.
  s.quotas = { Industry: 4 }
  assign(s)
  assert.equal(quarry.staff, 4)
  const a = instant(s, 'archery', 4, 4),
    p = resident(s)
  a.active = true
  const keep = all(s).find((b) => b.type === 'keep')
  Object.assign(keep.stock, { gold: (keep.stock.gold || 0) + 10, armaments: (keep.stock.armaments || 0) + 5 })
  assert(recruit(s, a))
  assert(!recruit(s, a))
  assign(s)
  assert.equal(p.job, 0)
  assert.equal(p.archer, a.id)
  s.enemies = [{ kind: 'raider', hp: 34, i: p.i + 2, cool: 0, delay: 0, step: 0 }]
  combat(s, 0.25)
  assert.equal(s.enemies[0].hp, 24)
})
test('festival pays gold once, lasts two days and respects free beds; taxes stop on demolition', () => {
  const s = game(),
    hall = instant(s, 'throne', 0, 4),
    square = instant(s, 'square', 4, 4)
  s.tax = 10
  get(s, 'keep').stock.gold = 60
  // Hovel pantries are full, so no head of household carries food away from the Keep during these ticks.
  for (const h of all(s)) if (h.type === 'hovel') h.pantry = { bread: 18 }
  assert(celebrate(s, square))
  assert(!celebrate(s, square))
  assert.equal(stock(s).gold, 10)
  council(s)
  const joy = s.joy
  // Two tax days pass before the festival ends: the daily tax is paid with a fractional carry.
  for (const t of [rules.day, rules.day * 2]) {
    s.time = t - 0.25
    tick(s)
  }
  s.time = s.festival - 0.25
  tick(s)
  assert.equal(s.visitors.visitors, 10)
  assert.equal(s.people.length, 15)
  assert(stock(s).gold > 10)
  remove(s, hall)
  assert.equal(s.tax, 0)
})
test('grain and fruit have distinct stores; winter stops crops and half of the food in general stores spoils at winter’s end', () => {
  const s = game(),
    g = get(s, 'granary'),
    fruit = instant(s, 'produce', 0, 4),
    farm = get(s, 'farm'),
    keep = all(s).find((b) => b.type === 'keep')
  assert(!accepts(g, 'fruit'))
  assert(accepts(fruit, 'fruit'))
  assert(!accepts(fruit, 'grain'))
  // Keep food out of villagers' hands so the numbers stay exact: freeze meals and give the hovels
  // enough in their pantries that no head of household fetches during the two ticks below.
  for (const p of s.people) p.meal = 99999
  // A hovel pantry holds 18: a full pantry means nobody fetches from the Keep during these ticks.
  for (const h of all(s)) if (h.type === 'hovel') h.pantry = { bread: 18 }
  g.stock.grain = 23
  fruit.stock.fruit = 19
  keep.stock = { grain: 10, fruit: 6, meat: 5 }
  s.time = rules.season * 3 - 0.25
  tick(s) // winter begins: nothing spoils yet
  assert.equal(keep.stock.grain, 10)
  assert.equal(s.yearBook.exposure, 0)
  s.time = rules.season * 4 - 0.25
  tick(s) // winter ends: half of every food type left in a general store is lost
  assert.equal(s.winterLoss, 5 + 3 + 3)
  assert.equal(keep.stock.grain, 5)
  assert.equal(keep.stock.fruit, 3)
  assert.equal(keep.stock.meat, 2)
  assert.equal(g.stock.grain, 23, 'a granary keeps grain and bread safe')
  assert.equal(fruit.stock.fruit, 19, 'produce storage keeps fruit safe')
  assert.equal(s.lastYear.exposure, 11, 'the yearly books record the exposure loss')
  assert.equal(s.yearBook.exposure, 0, 'a new food year starts in spring')
  assert(s.log.some((l) => /spoiled from exposure/.test(l.text)))
  // In winter the field lies fallow: the worker makes no progress on the crop.
  s.time = rules.season * 3 + 10
  s.season = 3
  const p = { i: at(s, -2, -1), cargo: {} }
  farm.progress = 9
  labor(s, p, farm, 1)
  assert.equal(farm.progress, 9)
})
test('irrigation restores barren soil, mill only boosts wheat, raised towers gain range', () => {
  const s = game(),
    b = get(s, 'farm'),
    o = get(s, 'orchard'),
    tower = get(s, 'tower')
  s.tiles[b.i].soil = 0
  assert.equal(soil(s, b.i), 0)
  instant(s, 'reservoir', 0, 4)
  assert.equal(soil(s, b.i), 1)
  const base = harvest(s, b),
    apples = harvest(s, o)
  instant(s, 'mill', -3, -2).staff = 1
  assert.equal(harvest(s, b), base + 9)
  assert.equal(harvest(s, o), apples)
  const range = reach(tower)
  assert(improve(s, tower))
  assert.equal(tower.upgrading, true, 'an upgrade is builder work now')
  assert.equal(reach(tower), range, 'the raised tower keeps its old range until the work is done')
  assert.equal(tower.work, book.tower.work / 2, 'an upgrade takes half the building time')
  build(s, tower, tower.work)
  assert.equal(tower.level, 2)
  assert.equal(reach(tower), range + 2)
})
test('active civic workers extinguish flames, bury the dead and enable limited dock trades', () => {
  const s = game(),
    dock = instant(s, 'dock', 0, 4),
    brigade = instant(s, 'firebrigade', 2, 4),
    yard = instant(s, 'cemetery', 4, 4),
    caretaker = instant(s, 'caretaker', 3, 4)
  s.time = 1
  const h = get(s, 'hovel')
  h.fire = 1
  brigade.active = true
  weather(s)
  assert.equal(h.fire, 0)
  caretaker.active = true
  caretaker.staff = 1
  s.corpses.push({ name: 'Bryn', i: at(s, 4, 3), time: 0 })
  council(s)
  assert.equal(yard.burials, 1)
  assert.equal(s.corpses.length, 0)
  s.ship = { until: 55, orders: 1 }
  assert(!merchant(s, 'buy'))
  dock.active = true
  assert(merchant(s, 'buy'))
  assert(!merchant(s, 'buy'))
  assert.equal(stock(s).stone, 35)
  // The merchant also sells wheat, apples, fish and tools, and fine rugs that warm every home for a year.
  s.ship = { until: 55, orders: 4 }
  const g0 = stock(s).grain
  assert(merchant(s, 'grain'))
  assert.equal(stock(s).grain, g0 + 10)
  assert(!merchant(s, 'invented'))
  all(s).find((b) => b.type === 'keep').stock.gold += 100
  assert(merchant(s, 'rugs'))
  assert.equal(s.rugsUntil, s.time + rules.year)
  assert(!merchant(s, 'rugs'), 'fine rugs last a year')
})
test('old saves keep plots and receive updated difficulty labels', () => {
  const s = game()
  s.mode = 'Frontier'
  const h = get(s, 'hovel')
  h.type = 'cottage'
  s.rival.sites[0].type = 'house'
  delete s.corpses
  const a = restore(JSON.stringify(s))
  assert.equal(a.mode, 'Summon')
  assert.equal(a.buildings[h.id].type, 'hovel')
  assert.equal(a.rival.sites[0].type, 'cottage')
  // A save from before rival kingdoms holds one unnamed rival; it loads as the first of three.
  const old = JSON.parse(JSON.stringify(a))
  old.rival = { ...old.rivals[0] }
  delete old.rival.name
  delete old.rival.port
  delete old.rivals
  delete old.rugsUntil
  const b = restore(JSON.stringify(old))
  assert.equal(b.rivals.length, 1)
  assert.equal(b.rival, b.rivals[0])
  assert.equal(b.rival.name, 'Greyhaven')
  assert.equal(b.rival.port, null)
  assert.equal(b.rugsUntil, 0)
  assert(!('rival' in JSON.parse(JSON.stringify(b))), 'the save stores the rival list once')
  assert.equal(fleetPeriod('Paxlon'), Infinity)
  assert(fleetPeriod('Vintar') < fleetPeriod('Summon'))
})
