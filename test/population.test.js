import test from 'node:test'
import assert from 'node:assert/strict'
import { game, tick } from '../src/game.js'
import { place, all, remove, build, invalid, soil } from '../src/town.js'
import { beds, population, assign, resident } from '../src/people.js'
import { council } from '../src/council.js'
import { rules } from '../src/catalog.js'
import { index, neighbors } from '../src/world.js'

test('a finished house adds its beds; visitors stay only when they enjoy their visit', () => {
  const s = game(71, 'Paxlon')
  for (const p of s.people) p.meal = 99999
  assert.equal(beds(s), 15)
  const site = place(s, 'cottage', index(34, 35), 0, false)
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
    if (t.kind !== 'grass' || t.h !== 0.32 || t.b || invalid(s, 'hovel', i)) return
    if (!neighbors(i).some((j) => !s.tiles[j].h)) return
    const d = Math.hypot((i % 128) - (s.capital % 128), Math.floor(i / 128) - Math.floor(s.capital / 128))
    if (d < best) {
      best = d
      spot = i
    }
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
  const wx = well.i % 128,
    wz = Math.floor(well.i / 128)
  const dist = (i) => Math.hypot((i % 128) - wx, Math.floor(i / 128) - wz)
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
