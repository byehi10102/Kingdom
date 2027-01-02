import test from 'node:test'
import assert from 'node:assert/strict'
import { game, tick, floodFarms, restore } from '../src/game.js'
import { place, all, stock, build, invalid, nearby, soil } from '../src/town.js'
import {
  start,
  population,
  assign,
  adjustCrew,
  resident,
  pantryTotal,
  pantryCap,
  pantryMeals,
  variety,
  varietyWindow,
} from '../src/people.js'
import { harvest, masterAt } from '../src/work.js'
import { foodReport, council } from '../src/council.js'
import { rules, book } from '../src/catalog.js'
import { index, distance, N } from '../src/world.js'

const freeze = (s) => {
  for (const p of s.people) p.meal = 99999
}

test('the food model constants match the design: 3 a year, taverns 42, fetch loads of 24 within 30 tiles', () => {
  assert.equal(rules.annual, 3)
  assert.equal(rules.meal * rules.annual, rules.year)
  assert.equal(rules.year, 720)
  assert.equal(rules.load, 24)
  assert.equal(rules.fetchRadius, 30)
  assert.equal(rules.exposure, 0.5)
  assert.equal(rules.masterAt, 3 * rules.year)
  assert.equal(book.tavern.annualFood, 42)
  assert.equal(book.largetavern.annualFood, 84)
  assert.deepEqual(book.hovel.pantry, { grain: 18 })
  assert.deepEqual(book.cottage.pantry, { grain: 45, fruit: 36, meat: 36, fish: 36 })
  assert.deepEqual(book.manor.pantry, { grain: 60, fruit: 60, meat: 60, fish: 60 })
  assert.deepEqual(book.granary.accepts, ['grain', 'bread'])
})

test('a resident eats one food a year of a random type from the home pantry', () => {
  const s = start()
  freeze(s)
  assign(s)
  const hovel = all(s).find((b) => b.type === 'hovel' && s.people.some((p) => p.head && p.home === b.id))
  assert(hovel && hovel.pantry, 'a hovel has a pantry')
  const p = s.people.find((q) => q.head && q.home === hovel.id)
  hovel.pantry = { bread: 9, grain: 10 }
  hovel.fill = false
  s.time = 100
  p.meal = 99
  const eaten0 = s.yearBook.eaten || 0
  for (let i = 0; i < 8; i++) {
    s.time += 0.25
    population(s, 0.25)
  }
  assert.equal(pantryTotal(hovel), 18, 'exactly one unit is eaten')
  assert(['bread', 'grain'].includes(p.lastFood), 'the meal is a random food type from the pantry')
  assert.equal(s.yearBook.eaten, eaten0 + 1, 'the yearly books count the meal')
  assert(p.meal >= 100 + rules.meal - 1 && p.meal <= s.time + rules.meal, 'the next meal is one year away')
  const next = p.meal
  for (let i = 0; i < 80; i++) {
    s.time += 0.25
    population(s, 0.25)
  }
  assert.equal(pantryTotal(hovel), 18, 'no second meal until next year')
  assert.equal(p.meal, next)
})

test('an empty pantry makes a resident hungry even when the keep is full, until the head of household fetches food', () => {
  const s = game(71, 'Paxlon')
  freeze(s)
  s.quotas = { Timber: 0, Food: 0, Defense: 0, Industry: 0 }
  const t0 = 130
  assign(s)
  // An idle resident who is not in the early-day resting window, in a house with a head of household.
  const p0 = s.people.find((q) => !q.head && !q.job && !q.baby && q.home && (t0 + q.id * 2) % rules.day >= 12)
  assert(p0, 'an idle resident lives in a house')
  const hovel = s.buildings[p0.home],
    head = s.people.find((q) => q.head && q.home === hovel.id)
  assert(hovel.pantry, 'the home has a pantry')
  assert(head, 'the household has a head')
  hovel.pantry = {}
  hovel.fill = false
  s.time = t0
  p0.meal = t0 - 1
  assert(stock(s).bread > 0, 'the keep holds food')
  const loadOf = () => (head.fetch?.load ? Object.values(head.fetch.load).reduce((a, b) => a + b, 0) : 0)
  s.time += 0.25
  population(s, 0.25)
  let carried = loadOf()
  assert.equal(p0.status, 'Hungry', 'a resident with an empty pantry is hungry despite food in the keep')
  assert.equal(pantryTotal(hovel), 0, 'nobody eats from a store directly')
  assert.equal(p0.meal, t0 - 1, 'the hungry resident has not eaten')
  assert.equal(p0.hp, 100, 'hunger takes a while to hurt')
  // The head of household walks to the store, carries a load home, and then the pantry feeds the resident.
  for (let i = 0; i < 240 && !p0.lastFood; i++) {
    s.time += 0.25
    population(s, 0.25)
    carried = Math.max(carried, loadOf())
  }
  assert(carried > 0 && carried <= rules.load, 'the head of household carries at most 8 units home')
  assert(p0.lastFood, 'the hungry resident eats once food reaches the pantry')
  assert(p0.meal > s.time, 'a meal resets the yearly meal clock')
  assert(pantryTotal(hovel) > 0 && pantryTotal(hovel) <= pantryCap(hovel), 'the pantry stays within its cap')
})

test('heads of household fill a cottage pantry to 153 in loads of 24 and never overfill it', () => {
  const s = game(71, 'Paxlon')
  s.peak = 25
  freeze(s)
  const keep = all(s).find((b) => b.type === 'keep')
  Object.assign(keep.stock, { grain: 200, bread: 100, meat: 100, fruit: 100, fish: 100, fillets: 100 })
  // Build a cottage right beside the keep so its household moves in and starts from an empty pantry.
  let best = -1,
    bd = 1e9
  for (let i = 0; i < s.tiles.length; i++) {
    if (invalid(s, 'cottage', i)) continue
    const d = Math.hypot((i % N) - (s.capital % N), Math.floor(i / N) - Math.floor(s.capital / N))
    if (d < bd) {
      bd = d
      best = i
    }
  }
  const site = place(s, 'cottage', best, 0, false)
  build(s, site, 100)
  const cottage = s.buildings[site.id]
  assert(cottage?.pantry, 'the cottage has a pantry')
  let sawFetch = false,
    maxLoad = 0
  // Migrant boats arrive at 360 s and settle at 420 s; the new heads of household then stock the cottage.
  for (let i = 0; i < 900 * 4 && pantryTotal(cottage) < 153; i++) {
    tick(s)
    for (const q of s.people) {
      if (!q.fetch || q.fetch.home !== cottage.id) continue
      sawFetch = true
      if (q.fetch.load) maxLoad = Math.max(maxLoad, Object.values(q.fetch.load).reduce((a, b) => a + b, 0))
    }
  }
  assert(sawFetch, 'a head of household of the cottage fetches food')
  assert(maxLoad > 0 && maxLoad <= rules.load, 'each trip carries at most 24 units')
  assert.equal(pantryCap(cottage), 153)
  assert.equal(pantryTotal(cottage), 153, 'the cottage pantry fills to 153')
  const p = cottage.pantry
  assert.equal((p.bread || 0) + (p.grain || 0), 45, '45 grain or bread')
  assert.equal(p.fruit, 36, '36 fruit')
  assert.equal(p.meat, 36, '36 meat')
  assert.equal((p.fish || 0) + (p.fillets || 0), 36, '36 fish or fillets')
  for (const h of all(s).filter((b) => b.type === 'hovel' && b.residents > 0)) assert(pantryTotal(h) <= 18, 'a hovel pantry holds at most 18')
})

test('no store within the fetch radius means empty pantries and hunger while food sits far away', () => {
  const s = game(71, 'Paxlon')
  const hovels = all(s).filter((b) => b.type === 'hovel' && b.residents > 0)
  assert(hovels.length >= 1)
  // Reset the radius to zero: the keep is now further than the allowed fetch distance.
  const saved = rules.fetchRadius
  rules.fetchRadius = 0
  // Make every grown resident due for a meal now, whatever the clock rolled, so hunger is certain.
  for (const p of s.people) if (!p.baby) p.meal = Math.min(p.meal, 1)
  try {
    for (let i = 0; i < 120 * 4; i++) tick(s)
  } finally {
    rules.fetchRadius = saved
  }
  assert(hovels.every((h) => pantryTotal(h) === 0), 'no food is fetched from beyond the radius')
  assert.equal(s.lastYear?.eaten || s.yearBook.eaten || 0, 0, 'nobody eats without a stocked pantry')
  assert(s.people.some((p) => !p.baby && s.time > p.meal + 2), 'residents with a due meal go hungry')
  assert(stock(s).bread + stock(s).grain > 0, 'food still sits in the keep')
  // With the normal 30-tile radius the heads of household stock the pantries and the meals resume.
  let ate = false
  for (let i = 0; i < 120 * 4 && !(ate && hovels.every((h) => pantryTotal(h) > 0)); i++) {
    tick(s)
    ate = ate || s.people.some((p) => p.lastFood)
  }
  assert(ate, 'with the radius restored the heads fetch food home and residents eat')
  assert(hovels.every((h) => pantryTotal(h) > 0), 'the hovels now hold food')
})

test('taverns eat 42 food a year (21 grain + 21 fruit) and lose their ale when the food runs out', () => {
  const s = start()
  s.peak = 25
  const spot = s.tiles.findIndex((_, i) => !invalid(s, 'tavern', i))
  assert(spot >= 0, 'a tavern fits on the home island')
  const site = place(s, 'tavern', spot, 0, true)
  assert(site, 'the tavern is placed')
  const tav = s.buildings[site.id]
  for (const b of all(s)) b.stock = {}
  freeze(s)
  s.quotas = { Food: 30, Timber: 0, Industry: 0, Defense: 0 }
  assign(s)
  if (!tav.staff) assert(adjustCrew(s, tav, 1))
  assert(tav.staff >= 1, 'the tavern has a worker')
  const keep = all(s).find((b) => b.type === 'keep')
  Object.assign(keep.stock, { grain: 60, fruit: 60 })
  const eaten0 = s.yearBook.eaten || 0
  const step = (from, to) => {
    for (let i = from; i <= to; i++) {
      s.time = i
      tav.active = true
      council(s)
    }
  }
  step(1, rules.year)
  assert.equal(keep.stock.grain, 39, '21 grain eaten in a year')
  assert.equal(keep.stock.fruit, 39, '21 fruit eaten in a year')
  assert.equal(s.yearBook.eaten, eaten0 + 42, '42 food eaten in the year')
  assert(tav.ale > s.time - 80, 'the tavern keeps its ale when supplied')
  // Without grain the tavern cannot brew: it stops eating fruit and its ale lapses after 80 seconds.
  keep.stock.grain = 0
  step(rules.year + 1, rules.year + 100)
  assert.equal(keep.stock.fruit, 39, 'fruit is not eaten while grain is missing')
  assert(tav.ale < s.time, 'the ale licence lapses')
  // Grain arrives again: the tavern eats one overdue unit at once (its debt is capped at one year),
  // then returns to its steady rate — no burst of 42 or more units.
  keep.stock.grain = 10
  step(rules.year + 101, rules.year + 110)
  assert.equal(keep.stock.grain, 9, 'one unit eaten at once on restock')
  assert.equal(keep.stock.fruit, 39, 'the next unit waits for the normal rate')
  step(rules.year + 111, rules.year + 101 + 52)
  assert.equal(keep.stock.grain + keep.stock.fruit, 45, 'three more units after about 51 s')
})

test('farm and orchard yearly yields follow soil, water, windmill and master worker', () => {
  const s = game(71, 'Paxlon')
  s.peak = 50
  freeze(s)
  const keep = all(s).find((b) => b.type === 'keep')
  Object.assign(keep.stock, { wood: 500, stone: 500, gold: 500, tools: 50 })
  const farm = all(s).find((b) => b.type === 'farm'),
    orchard = all(s).find((b) => b.type === 'orchard'),
    mill = all(s).find((b) => b.type === 'mill')
  mill.staff = 0
  assert(!hasWater(s, farm.i), 'the test farm starts dry')
  s.tiles[farm.i].soil = 1
  assert.equal(soil(s, farm.i), 1)
  assert.equal(harvest(s, farm), 15, '12 base + 3 fertile soil')
  s.tiles[farm.i].soil = 2
  assert.equal(harvest(s, farm), 18, '12 base + 6 very fertile soil')
  // Windmill: staffed and right next to the farm.
  let spot = -1
  for (let i = 0; i < s.tiles.length && spot < 0; i++) {
    if (i === farm.i || s.tiles[i].b || distance(i, farm.i) > 1) continue
    if (!invalid(s, 'mill', i)) spot = i
  }
  if (spot < 0) {
    const j = s.tiles.findIndex((t, i) => i !== farm.i && !t.h && distance(i, farm.i) <= 1 && t.kind === 'grass')
    assert(j >= 0, 'the farm has a grass neighbour tile')
    s.tiles[j].b = 0
    spot = j
  }
  const mill2 = place(s, 'mill', spot, 0, true)
  assert(mill2, 'the windmill is built next to the farm: ' + invalid(s, 'mill', spot))
  mill2.staff = 1
  assert.equal(harvest(s, farm), 27, '12 base + 6 soil + 9 windmill')
  // Master farmer: three years at the same crop job.
  const worker = { id: -1, job: farm.id, craft: 'farm', craftTime: rules.masterAt - 1, cargo: {}, meal: 99999, i: farm.i, hp: 100, home: 0, diet: {} }
  s.people.push(worker)
  assert.equal(masterAt(s, farm), false)
  assert.equal(harvest(s, farm), 27)
  worker.craftTime = rules.masterAt
  assert.equal(masterAt(s, farm), true)
  assert.equal(harvest(s, farm), 30, '12 base + 6 soil + 9 windmill + 3 master')
  s.people.pop()
  // Irrigation: a reservoir within range adds 3 grain and 12 fruit a year.
  const wSpot = openNear(s, farm.i, 6, 'reservoir')
  assert(wSpot >= 0, 'a reservoir fits within irrigation range of the farm')
  const res = place(s, 'reservoir', wSpot, 0, true)
  assert(res, 'the reservoir is built')
  assert.equal(harvest(s, farm), 30, '12 base + 6 soil + 9 windmill + 3 water')
  // Barren soil keeps no soil bonus when irrigated: only the +3 for irrigation is added.
  s.tiles[farm.i].soil = 0
  assert.equal(harvest(s, farm), 24, '12 base + 9 windmill + 3 irrigated barren soil')
  s.tiles[farm.i].soil = 2
  assert.equal(harvest(s, farm), 30, 'fertile soil again')
  // Orchard: 54 base + 3 per fertile tile (+6 very fertile) + 12 watered + 12 master orchardist.
  const soilSum = () => orchard.area.reduce((n, i) => n + soil(s, i), 0)
  const oWet = () => (orchard.area.some((i) => hasWater(s, i)) ? 12 : 0)
  const base = soilSum()
  assert.equal(harvest(s, orchard), 54 + base * 3 + oWet(), 'orchard base yield plus soil')
  for (const i of orchard.area) s.tiles[i].soil = 0
  assert.equal(harvest(s, orchard), 54 + soilSum() * 3 + oWet(), 'barren orchard: 54 fruit a year plus irrigation')
  for (const i of orchard.area) s.tiles[i].soil = 2
  assert.equal(harvest(s, orchard), 54 + 24 + oWet(), 'very fertile tiles add 6 fruit a year each')
  const picker = { id: -3, job: orchard.id, craft: 'orchard', craftTime: rules.masterAt, cargo: {}, meal: 99999, i: orchard.i, hp: 100, home: 0, diet: {} }
  s.people.push(picker)
  assert.equal(harvest(s, orchard), 54 + 24 + oWet() + 12, 'a master orchardist adds 12 fruit a year')
  s.people.pop()
})

function hasWater(s, i) {
  return (
    all(s).some((b) => book[b.type]?.irrigation && b.work <= 0 && !b.paused && distance(b.i, i) <= book[b.type].radius) ||
    all(s).some((b) => b.type === 'well' && b.work <= 0 && !b.paused && distance(b.i, i) <= book.well.radius)
  )
}

// First open tile within `range` tiles of `i` where `type` can be placed.
function openNear(s, i, range, type) {
  for (let j = 0; j < s.tiles.length; j++) if (j !== i && distance(j, i) <= range && !invalid(s, type, j)) return j
  return -1
}

test('diet variety counts the last three yearly meals, not just one year', () => {
  const s = game(71, 'Paxlon')
  s.time = 1500
  const p = { diet: { staples: 1000, fruit: 1300, protein: 1470 } }
  assert.equal(varietyWindow, rules.meal * 2 + 60)
  assert.equal(variety(s, p), 3, 'three different food groups over the last two years count')
  p.diet.staples = 900
  assert.equal(variety(s, p), 2, 'a fourth meal ago falls outside the window')
})

test('upgraded houses get a bigger pantry and more heads of household', () => {
  const s = game(71, 'Paxlon')
  freeze(s)
  s.quotas = { Timber: 0, Food: 0, Defense: 0, Industry: 0 }
  s.peak = 25
  const spot = s.tiles.findIndex((_, i) => !invalid(s, 'cottage', i))
  assert(spot >= 0)
  const cottage = place(s, 'cottage', spot, 0, true)
  assert(cottage)
  assign(s)
  cottage.residents = 12
  for (let i = 0; i < 12 && s.people.filter((p) => p.home === cottage.id).length < 12; i++) resident(s)
  s.people.forEach((p, i) => {
    if (i < 12) p.home = cottage.id
  })
  assign(s)
  assert.equal(pantryCap(cottage), 153)
  assert.equal(s.people.filter((p) => p.head && p.home === cottage.id).length, 2)
  cottage.level = 2
  assign(s)
  assert.equal(pantryCap(cottage), 306, 'an upgraded cottage holds twice the pantry')
  assert.equal(s.people.filter((p) => p.head && p.home === cottage.id).length, 4, 'and has four heads of household')
})

test('mastery time counts all the time a worker spends on the crop job, winter included', () => {
  const s = game(71, 'Paxlon')
  freeze(s)
  s.quotas = { Timber: 0, Food: 30, Industry: 0, Defense: 0, Civic: 0, Construction: 0 }
  assign(s)
  const farm = all(s).find((b) => b.type === 'farm')
  const worker = s.people.find((q) => q.job === farm.id)
  assert(worker && worker.craft === 'farm' && worker.craftTime === 0, 'a new farm worker starts at zero')
  s.time = 3 * 180 + 10
  s.season = 3
  for (let i = 0; i < 40; i++) tick(s)
  assert(worker.craftTime >= 10, 'ten seconds of winter work count toward mastery')
  assert.equal(masterAt(s, farm), false)
  worker.craftTime = rules.masterAt - 1
  assert.equal(masterAt(s, farm), false)
  worker.craftTime = rules.masterAt
  assert.equal(masterAt(s, farm), true, 'three years on the job make a master')
})

test('a master worker is made by three years of work on the farm or orchard, not by a stored flag', () => {
  const s = game(71, 'Paxlon')
  freeze(s)
  const farm = all(s).find((b) => b.type === 'farm')
  const p = { id: -2, job: farm.id, cargo: {}, meal: 99999, i: farm.i, hp: 100, craft: 'farm', craftTime: rules.masterAt, diet: {}, returning: false }
  s.people.push(p)
  assert.equal(masterAt(s, farm), true)
  p.craft = 'orchard'
  assert.equal(masterAt(s, farm), false, 'mastery only counts at the same crop job')
  s.people.pop()
})

test('flood water washes out a coastal farm’s growing crop but never inland farms or orchards', () => {
  const s = game(71, 'Paxlon')
  freeze(s)
  const coast = (type, skip) => s.tiles.findIndex((_, i) => i !== skip && !invalid(s, type, i) && nearby(s, i, 2, (t) => !t.h).length > 0)
  const oSpot = coast('orchard', -1)
  assert(oSpot >= 0, 'an orchard fits within 2 tiles of water')
  const orchard = place(s, 'orchard', oSpot, 0, true)
  const fSpot = coast('farm', -1)
  assert(fSpot >= 0, 'a farm fits within 2 tiles of water')
  const farm = place(s, 'farm', fSpot, 0, true)
  const inland = all(s).find((b) => b.type === 'farm' && b.id !== farm.id && nearby(s, b.i, 2, (t) => !t.h).length === 0)
  assert(inland, 'an inland farm stands more than 2 tiles from water')
  orchard.progress = 0.5
  farm.progress = 0.5
  inland.progress = 0.5
  const washed = () => s.log.filter((l) => /washed out/.test(l.text)).length
  const before = washed()
  s.weather = 'Storm'
  for (let i = 0; i < 80 && farm.progress > 0; i++) floodFarms(s)
  assert.equal(farm.progress, 0, 'the coastal farm loses its growing crop')
  assert.equal(inland.progress, 0.5, 'the inland farm is safe')
  assert.equal(orchard.progress, 0.5, 'orchards never flood')
  assert.equal(washed(), before + 1, 'the loss is logged')
  assert.equal(rules.flood, 0.25, 'storms flood a coastal farm with a 25% chance')
})

test('food report shows food on hand, years of food and last year’s produced, eaten and exposure', () => {
  const s = game(71, 'Paxlon')
  freeze(s)
  // One tavern adds its 42 a year to the yearly need.
  s.peak = 25
  const spot = s.tiles.findIndex((_, i) => !invalid(s, 'tavern', i))
  const tav = place(s, 'tavern', spot, 0, true)
  assert(tav, 'the tavern is placed')
  for (const b of all(s)) b.stock = {}
  const keep = all(s).find((b) => b.type === 'keep')
  keep.stock.grain = 100
  keep.stock.fruit = 40
  tav.staff = 1
  const eaters = s.people.filter((p) => !p.baby).length
  for (const p of s.people) if (p.home) s.buildings[p.home].pantry = { bread: 2 }
  const pantry = pantryMeals(s)
  assert(pantry > 0, 'home pantries count as food on hand')
  s.lastYear = { made: { grain: 60, fruit: 10, bread: 5 }, used: {}, eaten: 14, exposure: 6 }
  const r = foodReport(s)
  assert.equal(r.have, 140 + pantry)
  assert.equal(r.storeFood, 140)
  assert.equal(r.pantryFood, pantry)
  assert.equal(r.taverns, 42)
  assert.equal(r.need, eaters * rules.annual + 42)
  assert(Math.abs(r.years - (140 + pantry) / (eaters * rules.annual + 42)) < 1e-9)
  assert.equal(r.produced, 75)
  assert.equal(r.eaten, 14)
  assert.equal(r.exposure, 6)
  assert.equal(r.low, false, 'two and a half years of food is not a shortage')
  assert.equal(r.healthy, true)
  // Short stores make the report low and it names the shortfall.
  keep.stock.grain = 2
  keep.stock.fruit = 0
  for (const p of s.people) if (p.home) s.buildings[p.home].pantry = {}
  const r2 = foodReport(s)
  assert.equal(r2.have, 2)
  assert.equal(r2.low, true)
  assert.equal(r2.healthy, false)
  assert(r2.reasons.some((t) => /meals are stored/i.test(t)))
  assert(r2.advice.some((t) => /Farm, Orchard or Fishing Hut/.test(t)))
})

test('restoring an older save adds the food year books', () => {
  const s = game(71, 'Paxlon')
  const snap = JSON.parse(JSON.stringify(s))
  delete snap.yearBook
  delete snap.lastYear
  const r = restore(JSON.stringify(snap))
  assert.deepEqual(r.yearBook, { made: {}, used: {}, eaten: 0, exposure: 0 })
  assert.equal(r.lastYear, null)
})
