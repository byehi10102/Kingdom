import test from 'node:test'
import assert from 'node:assert/strict'
import { game, tick, step } from '../src/game.js'
import { all, invalid, place, build, stock } from '../src/town.js'
import { assign, crewMax, crewTarget, adjustCrew, adjustSector, autofillJobs, sectorInfo, workforce, population, resident } from '../src/people.js'
import { index } from '../src/world.js'
import { rules } from '../src/catalog.js'

const field = (s, key) => sectorInfo(s).find((r) => r.key === key)
const idle = (s) => s.people.filter((p) => !p.job && !p.baby).length

test('field + / − set workers per field; adding while everyone works moves a worker from another job', () => {
  const s = game(71, 'Paxlon')
  const quarry = all(s).find((b) => b.type === 'quarry'),
    farm = all(s).find((b) => b.type === 'farm'),
    orchard = all(s).find((b) => b.type === 'orchard')
  assert.equal(workforce(s), 10)
  assert.equal(crewMax(quarry), 4)
  assert.equal(crewTarget(quarry), 4)
  assert.equal(idle(s), 0, 'auto-staffing gives every idle worker an open job')
  const total = () => sectorInfo(s).reduce((n, r) => n + r.staff, 0)
  assert.equal(total(), 10)
  // Food has open workplaces but only a fair share of the 10 workers; + takes one from another job.
  const foodBefore = field(s, 'Food').staff,
    othersBefore = total() - foodBefore
  assert(foodBefore < field(s, 'Food').cap)
  assert(adjustSector(s, 'Food', 1))
  assert.equal(field(s, 'Food').staff, foodBefore + 1)
  assert.equal(total(), 10, 'everyone still works: the extra Food worker came from another job')
  assert.equal(total() - field(s, 'Food').staff, othersBefore - 1)
  assert.equal(idle(s), 0)
  assert(adjustSector(s, 'Food', -1))
  assert.equal(field(s, 'Food').staff, foodBefore)
  assert.equal(total(), 10, 'the freed worker fills an open job in another field')
  // Raising Food to its capacity and past it.
  const cap = field(s, 'Food').cap
  while (field(s, 'Food').staff < cap) assert(adjustSector(s, 'Food', 1))
  assert.equal(field(s, 'Food').staff, cap)
  assert(!adjustSector(s, 'Food', 1), 'cannot add beyond the field capacity')
  autofillJobs(s)
  assert.deepEqual(s.quotas, {})
  assert.equal(idle(s), 0)
  // + on one workplace: the orchard is unmanned at first; each + moves a worker into it.
  assert.equal(orchard.staff, 0)
  assert(adjustCrew(s, orchard, 1))
  assert.equal(orchard.staff, 1)
  assert(adjustCrew(s, orchard, 1))
  assert.equal(orchard.staff, 2)
  assert(adjustCrew(s, orchard, 1))
  assert.equal(orchard.staff, 3)
  assert(!adjustCrew(s, orchard, 1), 'orchard is full at its job limit of 3 (wiki)')
  assert(adjustCrew(s, orchard, -1))
  assert.equal(crewTarget(orchard), 2)
  assert(adjustCrew(s, orchard, -1))
  assert.equal(crewTarget(orchard), 1)
  assert.equal(orchard.staff, 1)
  while (crewTarget(quarry) > 0) adjustCrew(s, quarry, -1)
  assert.equal(crewTarget(quarry), 0)
  assert.equal(quarry.staff, 0)
  assert(!adjustCrew(s, quarry, -1))
  assert(adjustCrew(s, quarry, 1))
  assert.equal(quarry.staff, 1)
  autofillJobs(s)
  assert.equal(quarry.limit, undefined)
  assert.equal(crewTarget(quarry), 4)
  assert.equal(crewMax(farm), 1)
  assert.equal(farm.staff, 1)
  assert(!adjustCrew(s, farm, 1), 'the farm is fully staffed at its job limit')
})

test('food and health warnings never override the player’s job counts', () => {
  const s = game(71, 'Paxlon')
  for (const b of all(s)) if (b.stock) b.stock = {}
  s.quotas = { Food: 0 }
  for (const p of s.people) p.meal = s.time - 5
  assign(s)
  assert(s.emergency.food, 'low food sets a warning flag')
  assert.equal(field(s, 'Food').staff, 0, 'the manual Food count of 0 is respected')
  assert(s.log.some((l) => /food is running low/i.test(l.text)), 'the player gets a warning in the chronicle')
  // Restoring food clears the warning; the manual count still applies.
  all(s).find((b) => b.type === 'keep').stock = { grain: 999, bread: 999, wood: 500, stone: 500, gold: 500 }
  for (const p of s.people) p.meal = s.time + 30
  assign(s)
  assert(!s.emergency.food)
  assert.equal(field(s, 'Food').staff, 0)
  // Illness: a finished clinic sets the health warning but does not pull workers into Civic.
  s.peak = 50
  const spot = s.tiles.findIndex((_, i) => !invalid(s, 'clinic', i))
  assert(spot >= 0)
  const clinic = place(s, 'clinic', spot)
  build(s, clinic, 100)
  s.quotas = { Civic: 0 }
  s.people[0].sick = true
  assign(s)
  assert.equal(clinic.staff, 0, 'the manual Civic count is respected')
  assert(s.emergency.health)
})

test('every job can be assigned (even without inputs) and construction has no crew cap', () => {
  const s = game(71, 'Paxlon')
  s.peak = 25
  const keep = all(s).find((b) => b.type === 'keep')
  Object.assign(keep.stock, { wood: keep.stock.wood + 200, stone: keep.stock.stone + 200, gold: keep.stock.gold + 200 })
  // A bakery with no grain and no charcoal can still be staffed.
  const spot = s.tiles.findIndex((_, i) => !invalid(s, 'bakery', i))
  assert(spot >= 0)
  const bakery = place(s, 'bakery', spot)
  assert(bakery)
  build(s, bakery, 100)
  for (const b of all(s)) {
    delete b.stock.grain
    delete b.stock.coal
  }
  assign(s)
  assert.equal(bakery.staff, 0)
  assert(adjustCrew(s, bakery, 1), 'the job is not locked when inputs are missing')
  assert.equal(bakery.staff, 1)
  assert(adjustCrew(s, bakery, 1))
  assert.equal(bakery.staff, 2)
  assert(adjustCrew(s, bakery, 1))
  assert.equal(bakery.staff, 3, 'the bakery has 3 job slots (wiki)')
  assert(!adjustCrew(s, bakery, 1), 'the job limit still caps the bakery')
  // A felled-tree order is also always staffable.
  const tree = s.tiles.findIndex((t, i) => !invalid(s, 'cut', i))
  assert(tree >= 0)
  const cut = place(s, 'cut', tree)
  assert(adjustCrew(s, cut, 1))
  assert.equal(cut.staff, 1)
  // Construction: no builder cap — every remaining worker can build at once, spread over the site.
  const site = place(s, 'cottage', s.tiles.findIndex((_, i) => !invalid(s, 'cottage', i)))
  assert(site)
  assert.equal(crewMax(site), Infinity)
  s.quotas = { Construction: workforce(s) }
  assign(s)
  const builders = all(s).filter((b) => b.work && b.type !== 'cut')
  assert.equal(builders.reduce((n, b) => n + b.staff, 0), workforce(s), 'every worker can build at once')
  assert(site.staff > 3, 'a construction site takes more than three builders')
  assert(adjustCrew(s, site, -1))
  assert.equal(crewTarget(site), site.staff)
  autofillJobs(s)
  assert.equal(crewTarget(site), Infinity)
})

test('construction + moves a builder even from a boosted site; a refused + changes nothing; leaving builders return their load', () => {
  const s = game(71, 'Paxlon')
  s.peak = 50
  const keep = all(s).find((b) => b.type === 'keep')
  Object.assign(keep.stock, { wood: 999, stone: 999, gold: 999 })
  const spot = (st, type) => st.tiles.findIndex((_, i) => !invalid(st, type, i))
  const a = place(s, 'cottage', spot(s, 'cottage')), b = place(s, 'cottage', spot(s, 'cottage'))
  assert(a && b)
  s.quotas = { Timber: 0, Food: 0, Defense: 0, Industry: 0, Civic: 0, Construction: workforce(s) }
  assign(s)
  const w = s.people.filter((p) => !p.baby).length
  assert.equal(a.staff + b.staff, w, 'all workers build')
  assert(a.staff > 0 && b.staff > 0)
  const a0 = a.staff, b0 = b.staff
  assert(adjustCrew(s, a, 1), 'can add a builder to site A')
  assert.equal(a.staff, a0 + 1)
  assert.equal(b.staff, b0 - 1)
  const a1 = a.staff, b1 = b.staff
  assert(adjustCrew(s, b, 1), 'site B can still take a builder from boosted site A')
  assert.equal(b.staff, b1 + 1)
  assert.equal(a.staff, a1 - 1)
  // A single site with every worker already on it refuses + and keeps its boost unchanged.
  const t = game(71, 'Paxlon')
  t.peak = 50
  Object.assign(all(t).find((x) => x.type === 'keep').stock, { wood: 999, stone: 999, gold: 999 })
  const only = place(t, 'cottage', spot(t, 'cottage'))
  t.quotas = { Timber: 0, Food: 0, Defense: 0, Industry: 0, Civic: 0, Construction: workforce(t) }
  assign(t)
  assert.equal(only.staff, workforce(t))
  const boost0 = only.boost
  assert(!adjustCrew(t, only, 1), 'no worker is free to move')
  assert.equal(only.boost, boost0, 'a refused + does not change the workplace')
  // A builder who reserved a load returns it to the site when the crew leaves.
  const u = game(71, 'Paxlon')
  u.peak = 50
  Object.assign(all(u).find((x) => x.type === 'keep').stock, { wood: 999, stone: 999, gold: 999 })
  const site = place(u, 'cottage', spot(u, 'cottage'))
  let carried = false
  for (let n = 0; n < 240 && !carried; n++) {
    tick(u)
    carried = u.people.some((p) => p.job === site.id && p.haul)
  }
  assert(carried, 'a builder picked up a reserved load')
  const woodOf = () =>
    site.loads.filter((l) => l.k === 'wood').reduce((n, l) => n + l.n, 0) +
    u.people.filter((p) => p.job === site.id && p.haul?.k === 'wood').reduce((n, p) => n + p.haul.n, 0)
  const held = woodOf()
  u.quotas = { Timber: 0, Food: 0, Defense: 0, Industry: 0, Civic: 0, Construction: 0 }
  assign(u)
  assert.equal(u.people.filter((p) => p.job === site.id).length, 0)
  assert.equal(woodOf(), held, 'reserved wood goes back on the site load list')
})

test('quarries and mines need an adjacent deposit; woodcutters and foresters need a grove', () => {
  const s = game(71, 'Paxlon')
  s.peak = 75
  const quarryBad = s.tiles.findIndex((t, i) => t.kind === 'grass' && !t.b && invalid(s, 'quarry', i).includes('adjacent stone'))
  const quarryGood = s.tiles.findIndex((_, i) => !invalid(s, 'quarry', i))
  assert(quarryBad >= 0 && quarryGood >= 0)
  const bigBad = s.tiles.findIndex((_, i) => invalid(s, 'bigquarry', i).includes('adjacent stone'))
  assert(bigBad >= 0)
  assert(place(s, 'quarry', quarryGood))
  const woodBad = s.tiles.findIndex((t, i) => t.kind === 'grass' && !t.b && invalid(s, 'logger', i).includes('grove'))
  const woodGood = s.tiles.findIndex((_, i) => !invalid(s, 'logger', i))
  assert(woodBad >= 0 && woodGood >= 0)
  assert.match(invalid(s, 'nursery', woodBad), /grove/)
  assert(place(s, 'logger', woodGood))
})

test('4× speed runs the whole simulation four times as fast, not just walking', () => {
  const make = () => game(71, 'Paxlon')
  const a = make(),
    b = make(),
    c = make()
  const run = (s, speed, real) => {
    let acc = 0
    for (let n = 0; n < Math.round(real / 0.25); n++) acc = step(s, acc, speed, 0.25)
    return acc
  }
  run(a, 1, 48)
  run(b, 4, 48)
  run(c, 1, 192)
  assert.equal(a.time, 48, 'forty-eight real seconds at 1× is forty-eight game seconds')
  assert.equal(b.time, 192, 'forty-eight real seconds at 4× is 192 game seconds')
  assert.equal(c.time, 192)
  // Forty-eight fast seconds run exactly the same ticks as 192 normal seconds: resources, building and walking all scale.
  assert.deepEqual(JSON.parse(JSON.stringify(b)), JSON.parse(JSON.stringify(c)))
  // The flow ledger turns over at each day boundary, so count yesterday's finished ledger plus today's.
  const made = (s) =>
    Object.values(s.flow.made).reduce((n, v) => n + v, 0) + Object.values(s.last?.made || {}).reduce((n, v) => n + v, 0)
  assert(made(a) > 0 && made(b) > made(a), 'the 4× town produced more resources in the same real time')
  // Pause runs no ticks at all.
  const d = make()
  run(d, 0, 6)
  assert.equal(d.time, 0, 'pause runs no ticks')
})

test('a newcomer is counted in the job totals at once and can be put to work', () => {
  const s = game(71, 'Paxlon')
  s.peak = 25
  for (const p of s.people) p.meal = 99999
  // A finished cottage adds free beds; happy visitors settle in and become new residents.
  const site = place(s, 'cottage', index(s.home.x + 3, s.home.z + 4), 0, false)
  assert(site)
  build(s, site, 100)
  s.time = rules.arrival
  population(s, 0.25)
  const group = s.guests[0]
  assert(group && group.n >= 2)
  s.joy = 90
  s.time = group.until + 0.25
  const before = s.people.length
  population(s, 0.25)
  assert(s.people.length > before, 'the visitors stayed')
  assert(workforce(s) > 10, 'the grown newcomers count as workers')
  assert.equal(workforce(s), s.people.filter((p) => !p.baby && !p.guard && !p.archer).length, 'every grown newcomer counts')
  const staffed = () => sectorInfo(s).reduce((n, r) => n + r.staff, 0)
  assert.equal(staffed() + idle(s), workforce(s), 'the job totals add up with the newcomers')
  assert(staffed() <= workforce(s) && idle(s) === workforce(s) - staffed())
  // With manual field counts, an unassigned arrival stays in the Idle count and + puts a worker into that field.
  s.quotas = { Timber: 0, Food: 0, Defense: 0, Industry: 0, Civic: 0, Construction: 0 }
  assign(s)
  assert.equal(idle(s), workforce(s))
  const prior = workforce(s)
  resident(s)
  const workers = workforce(s)
  assert.equal(workers, prior + 1, 'the unassigned newcomer is counted in the workforce at once')
  const food = sectorInfo(s).find((r) => r.key === 'Food')
  assert(food && food.staff === 0 && food.cap > 0)
  assert(adjustSector(s, 'Food', 1), 'pressing + on Food takes the new worker')
  assert.equal(sectorInfo(s).find((r) => r.key === 'Food').staff, 1)
  assert.equal(idle(s), workers - 1)
  assert.equal(staffed() + idle(s), workers, 'one worker moved from Idle to Working')
})
