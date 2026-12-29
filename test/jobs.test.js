import test from 'node:test'
import assert from 'node:assert/strict'
import { game } from '../src/game.js'
import { all, invalid, place, build } from '../src/town.js'
import { assign, crewMax, crewTarget, adjustCrew, adjustSector, autofillJobs, sectorInfo } from '../src/people.js'

const field = (s, key) => sectorInfo(s).find((r) => r.key === key)

test('field + / − controls set workers per field; workplaces keep their own crew targets', () => {
  const s = game(71, 'Paxlon')
  const quarry = all(s).find((b) => b.type === 'quarry')
  assert.equal(crewMax(quarry), 4)
  assert.equal(crewTarget(quarry), 4)
  assert.equal(quarry.staff, 1)
  assert.equal(s.people.filter((p) => !p.job && !p.baby).length, 0, 'nobody idle while jobs are open')
  // + on an understaffed workplace asks its field for another worker.
  assert(adjustCrew(s, quarry, 1))
  assert.equal(quarry.staff, 2)
  assert(adjustCrew(s, quarry, 1))
  assert.equal(quarry.staff, 3)
  assert(adjustCrew(s, quarry, -1))
  assert.equal(crewTarget(quarry), 3)
  assert.equal(quarry.staff, 3)
  while (crewTarget(quarry) > 0) adjustCrew(s, quarry, -1)
  assert.equal(crewTarget(quarry), 0)
  assert.equal(quarry.staff, 0)
  assert(!adjustCrew(s, quarry, -1))
  adjustCrew(s, quarry, 1)
  assert.equal(quarry.staff, 1)
  autofillJobs(s)
  assert.equal(quarry.limit, undefined)
  assert.equal(crewTarget(quarry), 4)
  assert.deepEqual(s.quotas, {})
  const idle = () => s.people.filter((p) => !p.job && !p.baby).length
  // Field + / − moves workers between trades (more workers = higher priority) instead of reordering a list.
  const before = field(s, 'Food').staff
  assert(adjustSector(s, 'Food', -1))
  assert.equal(field(s, 'Food').staff, before - 1)
  assert.equal(idle(), 0, 'the freed worker moves to another open field')
  assert(adjustSector(s, 'Food', 1))
  assert.equal(field(s, 'Food').staff, before)
  // Taking many workers lets one field outrank the rest.
  const foodCap = field(s, 'Food').cap
  while (field(s, 'Food').staff < foodCap) assert(adjustSector(s, 'Food', 1))
  assert.equal(field(s, 'Food').staff, foodCap)
  assert(!adjustSector(s, 'Food', 1), 'cannot add beyond the field capacity')
  autofillJobs(s)
  assert.deepEqual(s.quotas, {})
  const farm = all(s).find((b) => b.type === 'farm')
  assert.equal(crewMax(farm), 1)
  assert(!adjustCrew(s, farm, 1)) // already fully staffed at its maximum, so no phantom extra worker
})

test('emergency: a starving town staffs every Food workplace first, even past a manual quota', () => {
  const s = game(71, 'Paxlon')
  for (const b of all(s)) if (b.stock) b.stock = {}
  s.quotas = { Food: 0 }
  for (const p of s.people) p.meal = s.time - 5
  assign(s)
  const food = field(s, 'Food')
  assert(food.cap > 0)
  assert.equal(food.staff, food.cap, 'Food pulls workers from other fields during a food emergency')
  assert(s.emergency.food)
  // When the larder is full and nobody is overdue, the manual quota applies again.
  all(s).find((b) => b.type === 'keep').stock = { grain: 999, bread: 999 }
  for (const p of s.people) p.meal = s.time + 30
  assign(s)
  assert(!s.emergency.food)
  assert.equal(field(s, 'Food').staff, 0)
})

test('emergency: when residents are sick, a finished Clinic is staffed first', () => {
  const s = game(71, 'Paxlon')
  const spot = s.tiles.findIndex((_, i) => !invalid(s, 'clinic', i))
  assert(spot >= 0)
  const clinic = place(s, 'clinic', spot)
  build(s, clinic, 100)
  s.quotas = { Civic: 0 }
  s.people[0].sick = true
  assign(s)
  assert.equal(clinic.staff, 2)
  assert(s.emergency.health)
})

test('quarries and mines need an adjacent deposit; woodcutters and foresters need a grove', () => {
  const s = game(71, 'Paxlon')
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
