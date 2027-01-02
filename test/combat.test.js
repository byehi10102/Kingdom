import test from 'node:test'
import assert from 'node:assert/strict'
import { start, recruit, resident, assign } from '../src/people.js'
import { all, place, passable, remove, stock } from '../src/town.js'
import { index, neighbors, X, Z, distance } from '../src/world.js'
import { combat, raid } from '../src/combat.js'
import { game, found } from '../src/game.js'
import { invalid } from '../src/town.js'
import { council } from '../src/council.js'
import { weather } from '../src/game.js'
import { rules, foes } from '../src/catalog.js'

function fight(s, n) {
  for (let i = 0; i < n * 4 && !s.lost; i++) {
    s.time += 0.25
    combat(s, 0.25)
  }
}

test('raiders can destroy an undefended capital', () => {
  const s = start()
  s.people = []
  raid(s, 4)
  fight(s, 180)
  assert(s.lost)
})

test('gate excludes raiders, a staffed ballista with Chamber of War fires, defenders recruit', () => {
  const s = start()
  place(s, 'chamber', index(24, 26), 0, true)
  place(s, 'throne', index(32, 35), 0, true)
  const gate = place(s, 'gate', index(35, 35), 0, true)
  assert(passable(s, gate.i))
  assert(!passable(s, gate.i, true))
  const b = place(s, 'ballista', index(34, 35), 0, true)
  b.active = true
  raid(s, 1)
  for (const e of s.enemies) {
    e.i = index(36, 35)
    e.delay = 0
  }
  fight(s, 0.25)
  assert.equal(s.shots.length, 1)
  assert(s.enemies.every((e) => e.hp <= 0))
  const post = place(s, 'barracks', index(23, 26), 0, true)
  const keep = all(s).find((b) => b.type === 'keep')
  Object.assign(keep.stock, { gold: (keep.stock.gold || 0) + 10, armaments: (keep.stock.armaments || 0) + 5 })
  const free = resident(s)
  assert(recruit(s, post))
  assert(s.people.some((p) => p.guard === post.id))
  fight(s, 1)
  assert(!s.lost)
})

test('a drake can fly over terrain and ignite food storage', () => {
  const s = start()
  // Drakes come with the dragon clock, never with a Viking wave: put one over the granary directly.
  const granary = all(s).find((b) => b.type === 'granary')
  s.enemies = [{ id: s.next++, kind: 'drake', i: granary.i, hp: foes.drake.hp, step: 0, cool: 0, delay: 0 }]
  fight(s, 120)
  assert(!all(s).some((b) => b.type === 'granary' && !b.fire))
})

test('raids, storm fires and illness wait until the settlement has grown', () => {
  const s = start()
  for (const b of all(s)) if (b.type === 'tower') remove(s, b)
  for (const p of s.people) p.meal = 99999
  for (let i = 0; i < 2600; i++) {
    s.time += 0.25
    combat(s, 0.25)
  }
  assert.equal(s.enemies.length, 0, 'no fleets while the settlement is small')
  for (let i = 0; i < 1500; i++) {
    s.time = i * 90 + 90
    weather(s)
  }
  assert(!all(s).some((b) => b.fire), 'no lightning fires while the settlement is small')
  for (let i = 0; i < 800; i++) council(s)
  assert(!s.people.some((p) => p.sick), 'no natural illness while the settlement is small')
  // Once the settlement reaches the threshold there are still no fleets until real defences stand.
  s.peak = rules.threatAt
  for (let i = 0; i < 800; i++) {
    s.time += 0.25
    combat(s, 0.25)
  }
  assert.equal(s.enemies.length, 0, 'no fleets without a tower or barracks')
  // With a finished tower, the fleet warns first and then lands.
  place(s, 'tower', index(34, 35), 0, true)
  let warned = false
  for (let i = 0; i < 1400 && !s.enemies.length; i++) {
    s.time += 0.25
    combat(s, 0.25)
    if (s.log.some((l) => /Scouts report a fleet/.test(l.text))) warned = true
  }
  assert(warned, 'a fleet warning is logged before the first raid')
  assert(s.enemies.length > 0, 'fleets arrive once defences stand')
  for (let i = 0; i < 40 && !all(s).some((b) => b.fire); i++) {
    s.time = 90 * 1000 + i * 90
    weather(s)
  }
  assert(all(s).some((b) => b.fire), 'storms can spark fires after the threshold')
})

test('vikings reuse their landing beach and raiders steal gold and flee', () => {
  const s = start()
  const keep = all(s).find((b) => b.type === 'keep')
  Object.assign(keep.stock, { gold: 50 })
  raid(s, 1)
  const beach = s.raidSpot
  assert(beach != null, 'first raid remembers its beach')
  s.enemies = []
  raid(s, 1)
  assert.equal(s.raidSpot, beach, 'later raids land on the same beach')
  assert(s.enemies.every((e) => e.i === beach))
  // Move the raiders beside the Keep: they steal gold from the Keep and flee with the haul.
  const door = keep.area.flatMap(neighbors).find((j) => j >= 0 && passable(s, j))
  assert(door != null)
  s.people = []
  for (const e of s.enemies) {
    e.i = door
    e.delay = 0
    e.cool = 0
    e.rev = -1
    e.path = null
  }
  for (let i = 0; i < 80 && s.enemies.length; i++) {
    s.time += 0.25
    combat(s, 0.25)
  }
  assert(stock(s).gold < 50, 'raiders steal gold')
  assert.equal(s.enemies.length, 0, 'raiders flee once they have a haul')
  assert(s.log.some((l) => /fled with \d+ gold/.test(l.text)))
})
