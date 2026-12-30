import test from 'node:test'
import assert from 'node:assert/strict'
import { start, population, assign, adjustCrew, adjustSector, sectorInfo } from '../src/people.js'
import { council, foodReport } from '../src/council.js'
import { place, stock, discard, all } from '../src/town.js'
import { index } from '../src/world.js'
const at = (s, dx, dz) => index(s.home.x + dx, s.home.z + dz)
test('service radius, taxation, treatment and daily accounting', () => {
  const s = start()
  for (const p of s.people) p.meal = 90
  council(s)
  const joy = s.joy
  place(s, 'throne', at(s, 4, 4), 0, true)
  s.tax = 35
  council(s)
  assert(s.joy < joy)
  const low = s.joy
  const b = place(s, 'clinic', at(s, 1, 4), 0, true)
  b.active = true
  const p = s.people[0]
  p.hp = 40
  p.sick = true
  for (let i = 1; i <= 40; i++) {
    s.time = i
    council(s)
  }
  assert(!p.sick && p.hp > 40)
  assert(s.joy > low)
  s.time = 60
  council(s)
  // Wiki tax rule: each Hovel pays 1.25 gold per 5% of tax a year; 3 hovels at 35% = 26.25 gold a year → 2 a day.
  assert.equal(stock(s).gold, 20)
  assert.equal(s.last.made.gold, 2)
  discard(s, 'gold')
  assert.equal(stock(s).gold, 10)
})
test('council records the breakdown of happiness and health modifiers', () => {
  const s = start()
  for (const p of s.people) p.meal = 999
  council(s)
  assert(s.joyWhy && typeof s.joyWhy.base === 'number')
  assert(s.healthWhy && typeof s.healthWhy.clean === 'number')
  place(s, 'throne', at(s, 4, 4), 0, true)
  s.tax = 20
  council(s)
  assert.equal(s.joyWhy.tax, -18, 'taxes use the wiki table: 20% tax lowers happiness by 18')
  assert(s.healthWhy.clean > 0, 'residents covered by the village well are counted as having clean water')
})
test('food report explains low food and recommends a fix without changing job counts', () => {
  const s = start()
  for (const p of s.people) p.meal = 99999
  for (const b of all(s)) b.stock = {}
  s.quotas = { Food: 0 }
  assign(s)
  const r = foodReport(s)
  assert(!r.healthy)
  assert(r.reasons.some((t) => /no workers/i.test(t)), 'unmanned food buildings are named as the reason')
  assert(r.advice.some((t) => /Job Priority/.test(t)), 'the advice points at Job Priority (J)')
  // The report is advice only: every field keeps the counts the player set.
  assert.equal(sectorInfo(s).find((x) => x.key === 'Food').staff, 0)
  assert(s.emergency.food, 'low food still raises a warning')
  // With Food workers but empty stores, the report shows how few meals are stored.
  s.quotas = { Food: 6 }
  assign(s)
  const kept = sectorInfo(s).find((x) => x.key === 'Food').staff
  assert(kept > 0)
  for (const b of all(s)) b.stock = {}
  for (const p of s.people) p.meal = s.time - 5
  assign(s)
  const r2 = foodReport(s)
  assert(r2.reasons.some((t) => /meals? are stored/i.test(t)))
  assert(r2.advice.some((t) => /Farm, Orchard or Fishing Hut/.test(t)))
  assert.equal(sectorInfo(s).find((x) => x.key === 'Food').staff, kept, 'assign never overrides the manual Food count')
})
test('food report stays healthy in winter when the stores are full', () => {
  const s = start()
  s.time = 3 * 180 + 10
  for (const b of all(s)) b.stock = { grain: 60, bread: 60, fruit: 10 }
  for (const p of s.people) p.meal = s.time + 50
  const r = foodReport(s)
  assert.equal(r.healthy, true)
  assert.equal(r.low, false)
  assert.match(r.reasons[0], /looks healthy/)
  assert(r.reasons.some((t) => /winter/i.test(t)), 'winter is still listed as a note')
})
test('first harvest uses granary while shared storage remains available', () => {
  const s = start()
  for (let i = 1; i < 700; i++) {
    s.time = i / 4
    population(s, 0.25)
    if (i % 4 === 0) council(s)
  }
  assert(all(s).find((b) => b.type === 'granary').stock.grain > 0)
})
