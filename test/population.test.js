import test from 'node:test'
import assert from 'node:assert/strict'
import { game, tick, found } from '../src/game.js'
import { place, all, remove, build, invalid, soil, stock } from '../src/town.js'
import { beds, population, assign, resident, adjustCrew, recruit, pantryTotal, pantryCap } from '../src/people.js'
import { council } from '../src/council.js'
import { rules } from '../src/catalog.js'
import { index, neighbors, N } from '../src/world.js'

test('a finished house adds its beds; visitors stay only when they enjoy their visit', () => {
  const s = game(71, 'Paxlon')
  s.peak = 25
  for (const p of s.people) p.meal = 99999
  // Hovel pantries are more than half full, so no head of household carries food during these direct checks.
  for (const h of all(s)) if (h.type === 'hovel') h.pantry = { bread: 12 }
  assert.equal(beds(s), 15)
  const site = place(s, 'cottage', index(s.home.x + 3, s.home.z + 4), 0, false)
  assert.equal(beds(s), 15, 'an unfinished house adds no beds yet')
  build(s, site, 100)
  assert.equal(beds(s), 27, 'finishing the cottage adds 12 beds')
  assert.equal(s.people.length, 10)
  // A group arrives while morale is low and leaves.
  s.joy = 40
  s.time = rules.arrival
  population(s, 0.25)
  assert.equal(s.guests.length, 1)
  s.time = rules.arrival + rules.visit + 0.25
  population(s, 0.25)
  assert.equal(s.people.length, 10, 'unhappy visitors do not stay')
  assert.equal(s.visitors.settled, 0)
  // A group arrives; by the end of the visit morale is high and they decide to stay.
  s.joy = 40
  s.time = rules.arrival * 2
  population(s, 0.25)
  const group = s.guests[0]
  assert(group && group.n >= 2)
  s.joy = 85
  s.time = group.until + 0.25
  population(s, 0.25)
  assert.equal(s.people.length, 10 + group.n, 'happy visitors stay')
  assert(s.people.every((p) => p.home), 'newcomers move into the spare beds')
})

test('households welcome babies who grow up and can take jobs', () => {
  const s = game(71, 'Paxlon')
  // Two more residents fill the free beds so one hovel has two grown residents and room for a child.
  while (s.people.length < 12) resident(s)
  assign(s)
  for (const p of s.people) p.meal = 99999
  s.joy = 80
  s.time = rules.birth
  population(s, 0.25)
  const newborns = s.people.filter((p) => p.baby)
  assert(newborns.length >= 1, 'a house with two residents and a free bed welcomes a baby')
  assert(newborns[0].born === rules.birth)
  assign(s)
  assert(s.people.filter((p) => p.baby).every((p) => !p.job), 'children do not take jobs')
  const b = newborns[0]
  s.time = b.born + rules.growUp + 0.25
  population(s, 0.25)
  assert(!b.baby, 'the child grows up')
  assert(b.home, 'grown children keep their home')
})

test('without a well nearby villagers run to the sea and put a fire out', () => {
  const s = game(71, 'Paxlon')
  for (const b of [...all(s)]) if (b.type === 'well') remove(s, b)
  for (const p of s.people) p.meal = 99999
  // The coastal hovel plot nearest the Keep, so villagers can reach the shore quickly.
  let spot = -1,
    best = 1e9
  s.tiles.forEach((t, i) => {
    if (t.kind !== 'grass' || t.h !== 0.32 || t.b) return
    if (!neighbors(i).some((j) => !s.tiles[j].h)) return
    const d = Math.hypot((i % N) - (s.capital % N), Math.floor(i / N) - Math.floor(s.capital / N))
    if (d >= best) return
    let why = invalid(s, 'hovel', i)
    // The house road rule: lay a free road within 3 tiles of the coastal plot when none is near.
    for (let dz = -3; dz <= 3 && why === 'Houses need a road within 3 tiles'; dz++)
      for (let dx = -3; dx <= 3 && why === 'Houses need a road within 3 tiles'; dx++) {
        if (!dx && !dz) continue
        const j = index((i % N) + dx, Math.floor(i / N) + dz)
        if (j < 0 || invalid(s, 'road', j)) continue
        place(s, 'road', j, 0, true)
        why = invalid(s, 'hovel', i)
        if (!why) break
      }
    if (why) return
    best = d
    spot = i
  })
  assert(spot >= 0, 'needs a coastal hovel plot')
  const h = place(s, 'hovel', spot, 0, true)
  h.fire = 1
  let sea = false
  for (let i = 0; i < 90 * 4 && h.fire; i++) {
    tick(s)
    if (s.people.some((p) => /sea/.test(p.status))) sea = true
  }
  assert.equal(h.fire, 0, 'sea water puts the fire out')
  assert(sea, 'villagers run to the sea when no well covers the fire')
  assert(h.hp > 20, 'the hovel is saved')
})

test('a well waters homes, farms and fires only within its limited range', () => {
  const s = game(71, 'Paxlon')
  const well = all(s).find((b) => b.type === 'well')
  const wx = well.i % N,
    wz = Math.floor(well.i / N)
  const dist = (i) => Math.hypot((i % N) - wx, Math.floor(i / N) - wz)
  const near = s.tiles.findIndex((t, i) => i !== well.i && t.kind === 'grass' && t.h === 0.32 && !t.b && dist(i) <= 4)
  const far = s.tiles.findIndex((t, i) => t.kind === 'grass' && t.h === 0.32 && !t.b && dist(i) > 7 && dist(i) < 12)
  assert(near >= 0 && far >= 0)
  s.tiles[near].soil = 0
  s.tiles[far].soil = 0
  assert.equal(soil(s, near), 1, 'barren soil inside the well radius counts as fertile')
  assert.equal(soil(s, far), 0, 'barren soil outside the well radius stays barren')
  council(s)
  const farms = all(s).filter((b) => b.type === 'farm')
  assert(farms.some((b) => dist(b.i) <= 5 && b.watered), 'near farm is watered by the well')
  assert(farms.some((b) => dist(b.i) > 5 && !b.watered), 'far farm is not watered by the well')
})

test('villagers eat stored harvest and only turn hungry when food is missing', () => {
  const s = game(71, 'Paxlon')
  const keep = all(s).find((b) => b.type === 'keep')
  keep.stock.bread = 80
  const before = stock(s).bread
  for (let i = 0; i < 150 * 4; i++) tick(s)
  assert(stock(s).bread < before, 'stored bread is actually eaten')
  assert(!s.people.some((p) => p.status === 'Hungry'), 'no hungry villagers while food is stored')
})

test('villagers with nothing to do are Idle and wait by the Keep', () => {
  const s = game(71, 'Paxlon', 1, true)
  let best = -1, bd = 1e9
  for (let i = 0; i < s.tiles.length; i++) {
    if (invalid(s, 'keep', i)) continue
    const d = Math.hypot((i % N) - s.home.x, Math.floor(i / N) - s.home.z)
    if (d < bd) { bd = d; best = i }
  }
  assert(found(s, best))
  for (let i = 0; i < 14 * 4; i++) tick(s)
  assert(s.people.length >= 5)
  assert(s.people.every((p) => p.job === 0), 'no workplaces yet')
  assert(s.people.some((p) => p.status === 'Idle'), 'jobless settlers are listed as Idle')
})

test('idle villagers with a home rest inside it instead of walking around', () => {
  const s = game(71, 'Paxlon')
  for (const p of s.people) p.meal = 99999
  s.quotas = { Timber: 0, Food: 0, Defense: 0, Industry: 0 }
  assign(s)
  assert(s.people.every((p) => p.job === 0), 'all workers are idle')
  for (let i = 0; i < 16 * 4; i++) tick(s)
  const resting = s.people.filter((p) => !p.job && !p.baby && p.home)
  assert(resting.length >= 8)
  const idleNow = () => resting.filter((p) => p.status === 'Idle')
  assert(idleNow().length >= 4, 'several jobless residents are Idle')
  assert(idleNow().every((p) => p.insideHome), 'idle residents stay inside their house')
  const before = idleNow().map((p) => [p, p.i])
  for (let i = 0; i < 4 * 4; i++) tick(s)
  for (const [p, i] of before)
    if (p.status === 'Idle') assert(p.insideHome && p.i === i, 'idle residents do not wander the map')
  assert(before.filter(([p]) => p.status === 'Idle').length >= 4)
  // A due meal comes from the home pantry, so an idle resident with food at home eats without leaving the house.
  const eater = resting.find((p) => p.home && pantryTotal(s.buildings[p.home]) > pantryCap(s.buildings[p.home]) / 2)
  assert(eater, 'at least one resting resident has a well-stocked pantry')
  const eaterHome = s.buildings[eater.home],
    had = pantryTotal(eaterHome)
  eater.meal = s.time - 1
  for (let i = 0; i < 8; i++) tick(s)
  assert.equal(pantryTotal(eaterHome), had - 1, 'a due meal takes one food from the home pantry')
  assert.equal(eater.insideHome, true, 'idle residents eat at home and stay inside')
  const quarry = all(s).find((b) => b.type === 'quarry')
  assert(adjustCrew(s, quarry, 1))
  const worker = s.people.find((p) => p.job === quarry.id)
  assert(worker && worker.insideHome === false, 'a newly employed resident goes out to work')
  // Recruiting an idle resident into the guard also brings them back out of the house.
  const keep = all(s).find((b) => b.type === 'keep')
  Object.assign(keep.stock, { gold: (keep.stock.gold || 0) + 100, tools: (keep.stock.tools || 0) + 10, armaments: (keep.stock.armaments || 0) + 10 })
  const spot = s.tiles.findIndex((t) => t.kind === 'grass' && !t.b)
  const barracks = place(s, 'barracks', spot, 0, true)
  const idleAtHome = s.people.find((p) => !p.job && !p.baby && p.home && p.insideHome && p !== worker)
  assert(idleAtHome)
  assert(recruit(s, barracks))
  const guard = s.people.find((p) => p.guard === barracks.id)
  assert(guard && guard.insideHome === false, 'a recruited guard leaves home and is drawn')
  tick(s)
  assert.equal(guard.insideHome, false)
  // An idle resident with no food shows as Hungry instead of Idle.
  s.people.push({ id: 9001, name: 'Test', i: s.people[0].i, hp: 100, home: guard.home || s.people[0].home, job: 0, meal: s.time - 5, cargo: {}, status: 'Idle', sick: false, insideHome: true })
  for (const b of all(s)) {
    b.stock = {}
    if (b.pantry) b.pantry = {}
  }
  tick(s)
  const hungry = s.people.find((p) => p.id === 9001)
  assert.equal(hungry.status, 'Hungry')
  assert.equal(hungry.insideHome, true, 'a hungry idle resident still waits inside')
})
